"use client";

import { Clock3, Gauge } from "lucide-react";
import { useTranslations } from "next-intl";

interface AdhocEstimatesProps {
  estimatedDuration: number;
  exerciseCount: number;
  targetRpe: number;
}

export function AdhocEstimates({
  estimatedDuration,
  exerciseCount,
  targetRpe,
}: AdhocEstimatesProps) {
  const t = useTranslations("live");

  if (exerciseCount === 0) {
    return (
      <div className="session-facts adhoc-estimates-bottom">
        <span>
          <Clock3 aria-hidden="true" size={17} />
          {t("adhoc.estimates.zeroDuration")}
        </span>
        <span>
          <Gauge aria-hidden="true" size={17} />
          {t("adhoc.estimates.zeroMovements")}
        </span>
        <span>{t("adhoc.estimates.emptyRpe")}</span>
      </div>
    );
  }

  return (
    <div className="session-facts adhoc-estimates-bottom">
      <span>
        <Clock3 aria-hidden="true" size={17} />
        {t("adhoc.estimates.duration", { minutes: estimatedDuration })}
      </span>
      <span>
        <Gauge aria-hidden="true" size={17} />
        {exerciseCount === 1
          ? t("adhoc.estimates.movementSingular", { count: exerciseCount })
          : t("adhoc.estimates.movementPlural", { count: exerciseCount })}
      </span>
      <span>{t("adhoc.estimates.targetRpe", { rpe: targetRpe })}</span>
    </div>
  );
}
