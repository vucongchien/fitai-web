"use client";

import type { Timestamp } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError } from "@connectrpc/connect";
import { useCallback, useMemo, useSyncExternalStore } from "react";

import { watchSoloInvite } from "@/features/solo-match/api/solo-match-client";
import {
  checkInDeadlineMs,
  mapProtoMatchToSummary,
  timestampToIso,
} from "@/features/solo-match/domain/match-state";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import { InviteCloseReason } from "@/shared/api/gen/contracts/core/solo_match/v1/message/invite_message_pb";
import { parseInviteCode } from "@/shared/auth/solo-invite-redirect";

type InviteState =
  | { code: string; phase: "waiting"; deadlineMs: number }
  | { code: string; phase: "matched"; match: SoloMatchSummary; readyDeadlineMs: number }
  | { code: string; phase: "closed"; reason: InviteCloseReason }
  | { code: string; phase: "reconnecting" }
  | { code: string; phase: "signed-out" | "unavailable" };

const CLOSED_MESSAGES: Partial<Record<InviteCloseReason, string>> = {
  [InviteCloseReason.CANCELLED]: "You cancelled this invitation.",
  [InviteCloseReason.REPLACED]: "This link was replaced with a new one.",
  [InviteCloseReason.EXPIRED]: "The invitation expired before a friend accepted it.",
  [InviteCloseReason.ERROR]: "The invitation closed before the match could start.",
};

export function describeClosedInvite(reason: InviteCloseReason): string {
  return CLOSED_MESSAGES[reason] ?? "This invitation is no longer available.";
}

export function serverClockOffsetMs(serverTime?: Timestamp): number | undefined {
  const server = timestampToIso(serverTime);
  return server ? Date.parse(server) - Date.now() : undefined;
}

export function receivedInviteDeadline(expiresAt?: Timestamp, serverTime?: Timestamp): number {
  const expiry = timestampToIso(expiresAt);
  const offset = serverClockOffsetMs(serverTime);
  return (
    Date.now() +
    (expiry && offset !== undefined ? Math.max(0, Date.parse(expiry) - Date.now() - offset) : 0)
  );
}

function subscribeClock(onChange: () => void) {
  const timer = window.setInterval(onChange, 250);
  return () => window.clearInterval(timer);
}

export function useInviteSeconds(deadlineMs: number, initialSeconds = 0): number {
  return useSyncExternalStore(
    deadlineMs > 0 ? subscribeClock : idleClock,
    () => Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000)),
    () => (deadlineMs > 0 ? initialSeconds : 0),
  );
}

function idleClock() {
  return () => {};
}

class InviteLobbyStore {
  private state: InviteState | null = null;
  private listeners = new Set<() => void>();
  private request?: AbortController;
  private retryTimer?: number;
  private started = false;
  private serverOffsetMs?: number;

  constructor(private readonly storageKey: string) {}

  snapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  start = () => {
    this.started = true;
    if (this.state?.phase === "matched" || this.state?.phase === "closed") return this.stop;
    let code = this.state?.code;
    if (!code) {
      try {
        code = parseInviteCode(localStorage.getItem(this.storageKey));
      } catch {
        // Invitations remain available when browser storage is unavailable.
      }
    }
    if (code) this.connect(code);
    return this.stop;
  };

  private stop = () => {
    this.started = false;
    this.cancelWatch();
  };

  private cancelWatch() {
    this.request?.abort();
    this.request = undefined;
    window.clearTimeout(this.retryTimer);
  }

  watchCode = (code: string, deadlineMs: number) => {
    try {
      localStorage.setItem(this.storageKey, code);
    } catch {
      // The invite remains open on the server.
    }
    this.publish({ code, phase: "waiting", deadlineMs });
    if (this.started) this.connect(code);
  };

  retry = () => {
    if (this.started && this.state?.phase === "unavailable") this.connect(this.state.code);
  };

  reset = () => {
    this.cancelWatch();
    this.publish(null);
  };

  private publish(state: InviteState | null) {
    this.state = state;
    for (const listener of this.listeners) listener();
  }

  private finish(state: InviteState) {
    this.cancelWatch();
    if (state.phase === "matched" || state.phase === "closed") {
      try {
        if (localStorage.getItem(this.storageKey)?.toUpperCase() === state.code) {
          localStorage.removeItem(this.storageKey);
        }
      } catch {
        // Terminal status is still available in memory.
      }
    }
    this.publish(state);
  }

  private connect(code: string, attempt = 0) {
    this.cancelWatch();
    if (this.state?.phase !== "waiting") this.publish({ code, phase: "reconnecting" });
    const controller = new AbortController();
    this.request = controller;
    void this.watch(code, controller.signal, attempt);
  }

  private async watch(code: string, signal: AbortSignal, attempt: number) {
    let received = false;
    try {
      for await (const { event } of watchSoloInvite(code, signal)) {
        if (signal.aborted) return;
        received = true;
        if (event.case === "matched") {
          const offset = this.serverOffsetMs;
          const match = mapProtoMatchToSummary(
            event.value,
            offset === undefined ? undefined : Date.now() + offset,
          );
          this.finish({ code, phase: "matched", match, readyDeadlineMs: checkInDeadlineMs(match) });
          return;
        }
        if (event.case === "closed") {
          this.finish({ code, phase: "closed", reason: event.value });
          return;
        }
        if (event.case === "waiting") {
          this.serverOffsetMs = serverClockOffsetMs(event.value.serverTime);
          this.publish({
            code,
            phase: "waiting",
            deadlineMs: receivedInviteDeadline(event.value.expiresAt, event.value.serverTime),
          });
        }
      }
    } catch (error) {
      if (signal.aborted) return;
      switch (ConnectError.from(error).code) {
        case Code.NotFound:
          this.finish({ code, phase: "closed", reason: InviteCloseReason.UNSPECIFIED });
          return;
        case Code.Unauthenticated:
          this.finish({ code, phase: "signed-out" });
          return;
        case Code.Unavailable:
        case Code.DeadlineExceeded:
          break;
        default:
          this.finish({ code, phase: "unavailable" });
          return;
      }
    }
    if (signal.aborted) return;
    const next = received ? 0 : attempt;
    this.publish({
      code,
      phase: next >= inviteRetryDelays.length ? "unavailable" : "reconnecting",
    });
    const delay = inviteRetryDelays[next];
    if (delay !== undefined)
      this.retryTimer = window.setTimeout(() => this.connect(code, next + 1), delay);
  }
}

const inviteRetryDelays = [1_000, 2_000, 4_000];
const emptySnapshot = () => null;

export function useInviteLobby(userId: string) {
  const store = useMemo(() => new InviteLobbyStore(`fitai:solo-invite:v1:${userId}`), [userId]);
  const state = useSyncExternalStore(store.subscribe, store.snapshot, emptySnapshot);
  const mount = useCallback(
    (element: HTMLElement | null) => {
      if (element) return store.start();
    },
    [store],
  );
  return {
    code: state?.code ?? "",
    mount,
    reset: store.reset,
    retry: store.retry,
    state,
    watchCode: store.watchCode,
  };
}
