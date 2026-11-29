"use client";

import { CalendarX2, Feather, ShieldCheck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { checkInCopy, shortWeekday, WEEKDAY_NAMES } from "@/features/check-in/domain/check-in-copy";
import type { CheckInView } from "@/features/check-in/model/check-in.types";
import { respondToCheckInAction } from "@/features/check-in/server/check-in-actions";
import { FitAiMascotSvg } from "@/shared/ui/fitai-mascot-svg";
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
    <section aria-label="Coach check-in" className="checkin-card">
      <button
        aria-label="Dismiss"
        className="checkin-card__dismiss"
        disabled={isPending}
        onClick={() => respond("KEEP")}
        type="button"
      >
        <X aria-hidden="true" size={16} />
      </button>
      <div className="checkin-card__coach">
        <FitAiMascotSvg className="checkin-card__mascot" decorative />
        <p className="checkin-card__bubble">{headline}</p>
      </div>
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

function Footnote({ children }: { children: string }) {
  return (
    <p className="checkin-card__note">
      <ShieldCheck aria-hidden="true" size={13} />
      <span>{children}</span>
    </p>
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
      <div className="checkin-card__facts">
        <p className="checkin-card__fact checkin-card__fact--missed">
          <CalendarX2 aria-hidden="true" size={15} />
          <span>Missed: {checkIn.missedDates.join(", ")}</span>
        </p>
        {checkIn.sessionsToEase > 0 && (
          <p className="checkin-card__fact checkin-card__fact--ease">
            <Feather aria-hidden="true" size={15} />
            <span>
              We&apos;ll lighten {checkIn.sessionsToEase} {plural(checkIn.sessionsToEase)} in the
              next 7 days.
            </span>
          </p>
        )}
      </div>
      <div className="checkin-card__actions">
        <button
          className="checkin-card__btn checkin-card__btn--primary"
          disabled={isPending}
          onClick={() => respond("EASE", { onSuccess: onEased })}
          type="button"
        >
          Ease me back in
        </button>
        <button
          className="checkin-card__btn"
          disabled={isPending}
          onClick={() => respond("KEEP")}
          type="button"
        >
          Keep my plan
        </button>
      </div>
      <Footnote>Your plan only changes if you agree.</Footnote>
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
      <div className="checkin-card__facts">
        <p className="checkin-card__fact checkin-card__fact--missed">
          <CalendarX2 aria-hidden="true" size={15} />
          <span>
            Missed {day} {time}: {checkIn.missedDates.join(", ")}
          </span>
        </p>
      </div>
      {checkIn.moveOptions.length > 0 && (
        <div className="checkin-card__move">
          <div className="checkin-card__chips" role="radiogroup" aria-label="Move to">
            <span aria-hidden="true" className="checkin-card__label">
              Move to:
            </span>
            {checkIn.moveOptions.map((weekday) => (
              <button
                aria-checked={moveTo === weekday}
                className="checkin-card__chip"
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
          <p className="checkin-card__hint">Same time: {time}</p>
        </div>
      )}
      <div className="checkin-card__actions">
        {checkIn.moveOptions.length > 0 && (
          <button
            className="checkin-card__btn checkin-card__btn--primary"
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
            className="checkin-card__btn"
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
          className="checkin-card__btn"
          disabled={isPending}
          onClick={() => respond("KEEP")}
          type="button"
        >
          Keep my schedule
        </button>
      </div>
      <Footnote>Your schedule only changes if you agree.</Footnote>
    </>
  );
}
