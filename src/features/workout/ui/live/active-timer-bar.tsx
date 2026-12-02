"use client";

import { Check, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { CountdownRing } from "@/features/workout/ui/live/countdown-ring";

export function ActiveTimerBar({
  addSeconds = 10,
  display,
  hasInstrument,
  label,
  onAddTime,
  onDone,
  progress,
  timed,
}: {
  display: string;
  label: string;
  progress: number | null;
  onDone: () => void;
  onAddTime: () => void;
  addSeconds?: number;
  hasInstrument: boolean;
  /** Whether a clock is actually running, which is what "+10s" acts on. */
  timed: boolean;
}) {
  const t = useTranslations("live");

  if (!hasInstrument) {
    return (
      <div className="live-screen__footer live-screen__footer--confirm">
        <button
          aria-label={t("live.active.completeSetAria")}
          className="live-timerbar__confirm"
          onClick={onDone}
          type="button"
        >
          <Check aria-hidden="true" size={34} />
        </button>
      </div>
    );
  }

  return (
    <div className="live-screen__footer">
      {timed ? (
        <button
          aria-label={t("live.active.addSecondsAria", { seconds: addSeconds })}
          className="live-timerbar__side"
          onClick={onAddTime}
          type="button"
        >
          <Plus aria-hidden="true" size={20} />
          <span>{addSeconds}s</span>
        </button>
      ) : (
        <span />
      )}

      <CountdownRing display={display} label={label} progress={progress} tone="effort" />

      <button
        aria-label={t("live.active.done")}
        className="live-timerbar__done"
        onClick={onDone}
        type="button"
      >
        <Check aria-hidden="true" size={22} />
        <span>{t("live.active.done")}</span>
      </button>
    </div>
  );
}
