"use client";

import { Clock3 } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { formatSecondsClock } from "@/features/solo-match/domain/match-state";
import { LeaveMatchButton } from "@/features/solo-match/ui/leave-match-button";
import { Button, buttonVariants } from "@/shared/ui/button";

interface DuelWaitingNoticeProps {
  player: string;
  opponent: string;
  state: "waiting" | "connecting" | "reconnecting" | "error" | "expired" | "left" | "camera";
  seconds: number;
  onRetry: () => void;
  /** Present only before the duel starts; resolves to a message when leaving failed. */
  onLeave?: () => Promise<string | null>;
}

export function DuelWaitingNotice({
  player,
  opponent,
  state,
  seconds,
  onRetry,
  onLeave,
}: DuelWaitingNoticeProps) {
  const t = useTranslations("challenge.arenaPage");
  const closed = state === "expired" || state === "left";
  const headings = {
    camera: "Camera unavailable",
    connecting: "Connecting to the arena…",
    error: "Connection lost",
    expired: "The check-in window closed",
    left: `${opponent} left the match`,
    reconnecting: "Reconnecting to the arena…",
    waiting: `Waiting for ${opponent}`,
  };
  return (
    <section
      className="mx-auto flex w-full max-w-md flex-col justify-center gap-7 px-1 py-6 text-[var(--color-text)]"
      data-testid="duel-check-in"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-3 sm:gap-4">
        <div className="min-w-0 space-y-2">
          <p className="truncate text-sm font-semibold" title={player}>
            {player}
          </p>
          <div aria-hidden="true" className="h-1.5 rounded-full bg-[var(--color-action)]" />
        </div>
        <span className="pb-0.5 text-xs font-semibold text-[var(--color-text-muted)]">VS</span>
        <div className="min-w-0 space-y-2 text-right">
          <p className="truncate text-sm font-semibold" title={opponent}>
            {opponent}
          </p>
          <div aria-hidden="true" className="h-1.5 rounded-full bg-rose-500" />
        </div>
      </div>
      <div className="space-y-2 text-center">
        <h2 aria-live="polite" className="break-words text-base font-semibold">
          {headings[state]}
        </h2>
        {state === "left" ? (
          <p className="text-sm text-[var(--color-text-muted)]">
            {t("waitingDescription")}
          </p>
        ) : null}
        {seconds > 0 && !closed ? (
          <p className="inline-flex items-center gap-2 text-sm tabular-nums text-[var(--color-text-muted)]">
            <Clock3 aria-hidden="true" size={15} /> {formatSecondsClock(seconds)} {t("leftToCheckIn")}
          </p>
        ) : null}
        {state === "error" || state === "camera" ? (
          <div className="pt-2">
            <Button size="large" onClick={onRetry}>
              {state === "camera" ? "Try camera again" : "Reconnect"}
            </Button>
          </div>
        ) : null}
        {closed ? (
          <Link href="/challenge" className={buttonVariants({ className: "mt-2" })}>
            {t("backToChallenge")}
          </Link>
        ) : onLeave ? (
          <div className="pt-2">
            <LeaveMatchButton onLeave={onLeave} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
