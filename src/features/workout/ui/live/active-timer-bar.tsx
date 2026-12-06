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
  timed: boolean;
}) {
  const t = useTranslations("common.liveUi");
  const tCommon = useTranslations("common");
  if (!hasInstrument) {
    return (
      <div className="live-screen__footer live-screen__footer--confirm">
        <button
          aria-label={t("completeThisSet")}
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
          aria-label={`Add ${addSeconds} seconds`}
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
        aria-label={tCommon("done")}
        className="live-timerbar__done"
        onClick={onDone}
        type="button"
      >
        <Check aria-hidden="true" size={22} />
        <span>{tCommon("done")}</span>
      </button>
    </div>
  );
}
