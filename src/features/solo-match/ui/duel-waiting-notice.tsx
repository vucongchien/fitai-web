import { Clock3 } from "lucide-react";
import Link from "next/link";

import { formatSecondsClock } from "@/features/solo-match/domain/match-state";
import { Button, buttonVariants } from "@/shared/ui/button";

interface DuelWaitingNoticeProps {
  opponent: string;
  initials: string;
  state: "waiting" | "connecting" | "reconnecting" | "error" | "expired";
  seconds: number;
  onRetry: () => void;
}

export function DuelWaitingNotice({
  opponent,
  initials,
  state,
  seconds,
  onRetry,
}: DuelWaitingNoticeProps) {
  const headings = {
    connecting: "Connecting to the arena…",
    error: "Connection lost",
    expired: "The check-in window closed",
    reconnecting: "Reconnecting to the arena…",
    waiting: `Waiting for ${opponent}`,
  };
  return (
    <div className="absolute inset-x-3 top-3 z-20 rounded-[14px] bg-white p-4 text-[var(--color-text)] sm:inset-x-auto sm:left-4 sm:max-w-sm">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-action-soft)] font-bold text-[var(--color-action)]"
        >
          {initials}
        </span>
        <div className="min-w-0">
          <h2 aria-live="polite" className="break-words text-base font-bold">
            {headings[state]}
          </h2>
          <p className="text-sm text-[var(--color-text-muted)]">
            {state === "expired"
              ? "Both players must connect before the check-in ends."
              : state === "error"
                ? "Check your connection, then try joining again."
                : "Get into position while you wait."}
          </p>
        </div>
      </div>
      {state === "waiting" ? (
        <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold tabular-nums">
          <Clock3 aria-hidden="true" size={16} /> {formatSecondsClock(seconds)} left to check in
        </p>
      ) : null}
      {state === "error" ? (
        <Button size="large" className="mt-3 w-full" onClick={onRetry}>
          Reconnect
        </Button>
      ) : null}
      {state === "expired" ? (
        <Link href="/challenge" className={buttonVariants({ className: "mt-3 w-full" })}>
          Return to Solo Challenge
        </Link>
      ) : null}
    </div>
  );
}
