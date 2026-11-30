"use client";

import type { Timestamp } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError } from "@connectrpc/connect";
import { useCallback, useState, useSyncExternalStore } from "react";

import { watchSoloInvite } from "@/features/solo-match/api/solo-match-client";
import { mapProtoMatchToSummary, timestampToIso } from "@/features/solo-match/domain/match-state";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import { InviteCloseReason } from "@/shared/api/gen/contracts/core/solo_match/v1/message/invite_message_pb";
import { safeInternalRedirect } from "@/shared/auth/solo-invite-redirect";

type InviteState =
  | { code: string; phase: "waiting"; deadlineMs: number }
  | { code: string; phase: "matched"; match: SoloMatchSummary }
  | { code: string; phase: "closed"; reason: InviteCloseReason }
  | { code: string; phase: "reconnecting" }
  | { code: string; phase: "signed-out" };

const CLOSED_MESSAGES: Partial<Record<InviteCloseReason, string>> = {
  [InviteCloseReason.CANCELLED]: "You cancelled this invitation.",
  [InviteCloseReason.REPLACED]: "This link was replaced with a new one.",
  [InviteCloseReason.EXPIRED]: "Your friend didn’t accept within 10 minutes.",
  [InviteCloseReason.ERROR]: "The invitation closed before the match could start.",
};

export function describeClosedInvite(reason: InviteCloseReason): string {
  return CLOSED_MESSAGES[reason] ?? "This invitation is no longer available.";
}

export function receivedInviteDeadline(expiresAt?: Timestamp, serverTime?: Timestamp): number {
  const expiry = timestampToIso(expiresAt);
  const server = timestampToIso(serverTime);
  return Date.now() + (expiry && server ? Math.max(0, Date.parse(expiry) - Date.parse(server)) : 0);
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

export function useInviteLobby(userId: string) {
  const storageKey = `fitai:solo-invite:v1:${userId}`;
  const [code, setCode] = useState("");
  const [outcome, setOutcome] = useState<InviteState | null>(null);

  const subscribeSavedCode = useCallback(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved && safeInternalRedirect(`/challenge/invite/${saved}`)) setCode(saved);
    } catch {
      // The lobby remains usable when browser storage is disabled.
    }
    return () => {};
  }, [storageKey]);
  useSyncExternalStore(
    subscribeSavedCode,
    () => 0,
    () => 0,
  );

  const subscribeWatch = useCallback(() => {
    if (!code) return () => {};
    const scope = new AbortController();
    let request: AbortController | undefined;
    let timer: number | undefined;
    let retryDelay = 1_000;

    function reconnect() {
      request?.abort();
      window.clearTimeout(timer);
      request = new AbortController();
      void watch(request.signal);
    }

    async function watch(signal: AbortSignal) {
      try {
        for await (const { event } of watchSoloInvite(code, signal)) {
          if (signal.aborted || scope.signal.aborted) return;
          retryDelay = 1_000;
          if (event.case === "matched") {
            setOutcome({ code, phase: "matched", match: mapProtoMatchToSummary(event.value) });
            scope.abort();
            return;
          }
          if (event.case === "closed") {
            setOutcome({ code, phase: "closed", reason: event.value });
            scope.abort();
            return;
          }
          if (event.case === "waiting") {
            setOutcome({
              code,
              phase: "waiting",
              deadlineMs: receivedInviteDeadline(event.value.expiresAt, event.value.serverTime),
            });
          }
        }
      } catch (error) {
        if (signal.aborted || scope.signal.aborted) return;
        const rpc = ConnectError.from(error);
        if (rpc.code === Code.NotFound || rpc.code === Code.Unauthenticated) {
          setOutcome(
            rpc.code === Code.NotFound
              ? { code, phase: "closed", reason: InviteCloseReason.UNSPECIFIED }
              : { code, phase: "signed-out" },
          );
          scope.abort();
          return;
        }
      }
      if (signal.aborted || scope.signal.aborted) return;
      setOutcome({ code, phase: "reconnecting" });
      timer = window.setTimeout(reconnect, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 8_000);
    }

    const onVisible = () => {
      if (!scope.signal.aborted && document.visibilityState === "visible") reconnect();
    };
    document.addEventListener("visibilitychange", onVisible, { signal: scope.signal });
    reconnect();
    return () => {
      scope.abort();
      request?.abort();
      window.clearTimeout(timer);
    };
  }, [code]);
  useSyncExternalStore(
    subscribeWatch,
    () => 0,
    () => 0,
  );

  function watchCode(newCode: string, deadlineMs: number) {
    setOutcome({ code: newCode, phase: "waiting", deadlineMs });
    setCode(newCode);
    try {
      localStorage.setItem(storageKey, newCode);
    } catch {
      // A valid invite remains open on the server.
    }
  }

  return { code, state: outcome?.code === code ? outcome : null, watchCode };
}
