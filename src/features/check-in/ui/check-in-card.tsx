"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { checkInCopy, shortWeekday, WEEKDAY_NAMES } from "@/features/check-in/domain/check-in-copy";
import type { CheckInView } from "@/features/check-in/model/check-in.types";
import { respondToCheckInAction } from "@/features/check-in/server/check-in-actions";
import { toast } from "@/shared/ui/toast";

interface CheckInCardProps {
  checkIn: CheckInView;
  coachStyle: string;
}

type Respond = (
  choice: "EASE" | "KEEP" | "MOVE" | "REMOVE",
  options?: { moveTo?: number; onSuccess?: (easedSessions: number) => void },
) => void;

type StuckSlot = Extract<CheckInView, { kind: "STUCK_SLOT" }>;

function plural(n: number): string {
  return n === 1 ? "session" : "sessions";
}

export function CheckInCard({ checkIn, coachStyle }: CheckInCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dismissed, setDismissed] = useState(false);
  const { headline } = checkInCopy(
    checkIn.kind,
    coachStyle,
    checkIn.kind === "STUCK_SLOT" ? checkIn.day : undefined,
  );

  const respond: Respond = (choice, options) => {
    startTransition(async () => {
      try {
        const res =
          options?.moveTo === undefined
            ? await respondToCheckInAction(checkIn.id, choice)
            : await respondToCheckInAction(checkIn.id, choice, options.moveTo);
        if (!res.success) {
          toast.error(res.message || "Could not save your answer. Please try again.");
          router.refresh();
          return;
        }
        options?.onSuccess?.(res.easedSessions ?? 0);
        setDismissed(true);
        router.refresh();
      } catch {
        toast.error("Could not save your answer. Please try again.");
      }
    });
  };

  if (dismissed) {
    return null;
  }

  return (
    <section aria-label="Coach check-in" className="relative space-y-3 rounded-2xl border p-4">
      <button
        aria-label="Dismiss"
        className="absolute right-3 top-3"
        disabled={isPending}
        onClick={() => respond("KEEP")}
        type="button"
      >
        <X aria-hidden="true" size={16} />
      </button>
      <p className="pr-6 font-medium">{headline}</p>
      {checkIn.kind === "STUCK_SLOT" ? (
        <StuckSlotBody checkIn={checkIn} isPending={isPending} respond={respond} />
      ) : (
        <MissedStreakBody
          checkIn={checkIn}
          isPending={isPending}
          respond={respond}
          onViewSchedule={() => router.push("/roadmap")}
        />
      )}
    </section>
  );
}

interface MissedStreakBodyProps {
  checkIn: Extract<CheckInView, { kind: "MISSED_STREAK" }>;
  isPending: boolean;
  respond: Respond;
  onViewSchedule: () => void;
}

function MissedStreakBody({ checkIn, isPending, respond, onViewSchedule }: MissedStreakBodyProps) {
  const onEased = (eased: number) => {
    if (eased > 0) {
      toast.success(`Lightened ${eased} upcoming ${plural(eased)}`, {
        action: { label: "View schedule →", onClick: onViewSchedule },
      });
    } else {
      toast.success("Your plan is up to date.");
    }
  };

  return (
    <>
      <p className="text-sm">Missed: {checkIn.missedDates.join(", ")}</p>
      {checkIn.sessionsToEase > 0 && (
        <p className="text-sm">
          We&apos;ll lighten {checkIn.sessionsToEase} {plural(checkIn.sessionsToEase)} in the next 7
          days.
        </p>
      )}
      <div className="flex gap-2">
        <button
          className="rounded-xl bg-black px-4 py-2 text-white"
          disabled={isPending}
          onClick={() => respond("EASE", { onSuccess: onEased })}
          type="button"
        >
          Ease me back in
        </button>
        <button
          className="rounded-xl border px-4 py-2"
          disabled={isPending}
          onClick={() => respond("KEEP")}
          type="button"
        >
          Keep my plan
        </button>
      </div>
      <p className="text-xs opacity-70">Your plan only changes if you agree.</p>
    </>
  );
}

interface StuckSlotBodyProps {
  checkIn: StuckSlot;
  isPending: boolean;
  respond: Respond;
}

function StuckSlotBody({ checkIn, isPending, respond }: StuckSlotBodyProps) {
  const [moveTo, setMoveTo] = useState<number>();
  const { day, time } = checkIn;

  return (
    <>
      <p className="text-sm">
        Missed {day} {time}: {checkIn.missedDates.join(", ")}
      </p>
      {checkIn.moveOptions.length > 0 && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Move to">
            <span aria-hidden="true" className="text-sm">
              Move to:
            </span>
            {checkIn.moveOptions.map((weekday) => (
              <button
                aria-checked={moveTo === weekday}
                className={`rounded-full border px-3 py-1 text-sm ${
                  moveTo === weekday ? "bg-black text-white" : ""
                }`}
                disabled={isPending}
                key={weekday}
                onClick={() => setMoveTo(weekday)}
                role="radio"
                type="button"
              >
                {shortWeekday(weekday)}
              </button>
            ))}
          </div>
          <p className="text-xs opacity-70">Same time: {time}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {checkIn.moveOptions.length > 0 && (
          <button
            className="rounded-xl bg-black px-4 py-2 text-white disabled:opacity-50"
            disabled={isPending || moveTo === undefined}
            onClick={() =>
              moveTo !== undefined &&
              respond("MOVE", {
                moveTo,
                onSuccess: () =>
                  toast.success(`Moved to ${WEEKDAY_NAMES[moveTo]}. Your plan is being updated.`),
              })
            }
            type="button"
          >
            Move session
          </button>
        )}
        {checkIn.canRemove && (
          <button
            className="rounded-xl border px-4 py-2"
            disabled={isPending}
            onClick={() =>
              respond("REMOVE", {
                onSuccess: () =>
                  toast.success(`Removed ${day} from your schedule. Your plan is being updated.`),
              })
            }
            type="button"
          >
            Remove {day}
          </button>
        )}
        <button
          className="rounded-xl border px-4 py-2"
          disabled={isPending}
          onClick={() => respond("KEEP")}
          type="button"
        >
          Keep my schedule
        </button>
      </div>
      <p className="text-xs opacity-70">Your schedule only changes if you agree.</p>
    </>
  );
}
