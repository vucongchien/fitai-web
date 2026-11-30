import { Clock3 } from "lucide-react";
import Link from "next/link";

import { formatSecondsClock } from "@/features/solo-match/domain/match-state";
import { buttonVariants } from "@/shared/ui/button";

interface DuelWaitingNoticeProps {
  opponent: string;
  initials: string;
  state: "waiting" | "reconnecting" | "expired";
  seconds: number;
}

export function DuelWaitingNotice({ opponent, initials, state, seconds }: DuelWaitingNoticeProps) {
  const expired = state === "expired";
  const heading = expired
    ? "The check-in window closed"
    : state === "reconnecting"
      ? `Reconnecting with ${opponent}…`
      : `Waiting for ${opponent}`;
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
            {heading}
          </h2>
          <p className="text-sm text-[var(--color-text-muted)]">
            {expired ? `${opponent} didn’t enter in time.` : "Get into position while you wait."}
          </p>
        </div>
      </div>
      {state === "waiting" ? (
        <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold tabular-nums">
          <Clock3 aria-hidden="true" size={16} /> {formatSecondsClock(seconds)} left to check in
        </p>
      ) : null}
      {expired ? (
        <Link href="/challenge" className={buttonVariants({ className: "mt-3 w-full" })}>
          Return to Solo Challenge
        </Link>
      ) : null}
    </div>
  );
}
