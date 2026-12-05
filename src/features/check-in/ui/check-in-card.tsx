"use client";

import { CalendarX2, Feather, ShieldCheck, X } from "lucide-react";
import { useTranslations } from "next-intl";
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

export function CheckInCard({ checkIn, coachStyle }: CheckInCardProps) {
  const t = useTranslations("home.checkIn");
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
          toast.error(res.message || t("saveError"));
          router.refresh();
          return;
        }
        options?.onSuccess?.(res.easedSessions ?? 0);
        setDismissed(true);
        router.refresh();
      } catch {
        toast.error(t("saveError"));
      }
    });
  };

  if (dismissed) {
    return null;
  }

  return (
    <section aria-label={t("title")} className="checkin-card">
      <button
        aria-label={t("dismiss")}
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
  const t = useTranslations("home.checkIn");
  const onEased = (eased: number) => {
    if (eased > 0) {
      toast.success(t("lightened", { count: eased }), {
        action: { label: t("viewSchedule"), onClick: onViewSchedule },
      });
    } else {
      toast.success(t("planUpToDate"));
    }
  };

  return (
    <>
      <div className="checkin-card__facts">
        <p className="checkin-card__fact checkin-card__fact--missed">
          <CalendarX2 aria-hidden="true" size={15} />
          <span>{t("missed", { dates: checkIn.missedDates.join(", ") })}</span>
        </p>
        {checkIn.sessionsToEase > 0 && (
          <p className="checkin-card__fact checkin-card__fact--ease">
            <Feather aria-hidden="true" size={15} />
            <span>{t("willLighten", { count: checkIn.sessionsToEase })}</span>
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
          {t("easeMeIn")}
        </button>
        <button
          className="checkin-card__btn"
          disabled={isPending}
          onClick={() => respond("KEEP")}
          type="button"
        >
          {t("keepPlan")}
        </button>
      </div>
      <Footnote>{t("planConsent")}</Footnote>
    </>
  );
}

interface StuckSlotBodyProps {
  checkIn: StuckSlot;
  isPending: boolean;
  respond: Respond;
}

function StuckSlotBody({ checkIn, isPending, respond }: StuckSlotBodyProps) {
  const t = useTranslations("home.checkIn");
  const [moveTo, setMoveTo] = useState<number>();
  const { day, time } = checkIn;

  return (
    <>
      <div className="checkin-card__facts">
        <p className="checkin-card__fact checkin-card__fact--missed">
          <CalendarX2 aria-hidden="true" size={15} />
          <span>{t("missedSlot", { day, time, dates: checkIn.missedDates.join(", ") })}</span>
        </p>
      </div>
      {checkIn.moveOptions.length > 0 && (
        <div className="checkin-card__move">
          <div className="checkin-card__chips" role="radiogroup" aria-label={t("moveToAria")}>
            <span aria-hidden="true" className="checkin-card__label">
              {t("moveTo")}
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
          <p className="checkin-card__hint">{t("sameTime", { time })}</p>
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
                onSuccess: () => toast.success(t("moved", { day: WEEKDAY_NAMES[moveTo] })),
              })
            }
            type="button"
          >
            {t("moveSession")}
          </button>
        )}
        {checkIn.canRemove && (
          <button
            className="checkin-card__btn"
            disabled={isPending}
            onClick={() =>
              respond("REMOVE", {
                onSuccess: () => toast.success(t("removed", { day })),
              })
            }
            type="button"
          >
            {t("removeDay", { day })}
          </button>
        )}
        <button
          className="checkin-card__btn"
          disabled={isPending}
          onClick={() => respond("KEEP")}
          type="button"
        >
          {t("keepSchedule")}
        </button>
      </div>
      <Footnote>{t("scheduleConsent")}</Footnote>
    </>
  );
}
