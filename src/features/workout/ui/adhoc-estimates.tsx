"use client";

import { Clock3, Gauge } from "lucide-react";
import { useTranslations } from "next-intl";

interface AdhocEstimatesProps {
  estimatedDuration: number;
  exerciseCount: number;
  targetRpe?: number;
}

export function AdhocEstimates({
  estimatedDuration,
  exerciseCount,
  targetRpe,
}: AdhocEstimatesProps) {
  const t = useTranslations("live.adhocUi");
  if (exerciseCount === 0) {
    return (
      <div className="session-facts adhoc-estimates-bottom">
        <span>
          <Clock3 aria-hidden="true" size={17} />
          {t("estZeroMin")}
        </span>
        <span>
          <Gauge aria-hidden="true" size={17} />
          {t("estZeroMovements")}
        </span>
        <span>{t("estTargetEmpty")}</span>
      </div>
    );
  }

  return (
    <div className="session-facts adhoc-estimates-bottom">
      <span>
        <Clock3 aria-hidden="true" size={17} />
        {t("estMin", { min: estimatedDuration })}
      </span>
      <span>
        <Gauge aria-hidden="true" size={17} />
        {exerciseCount} {exerciseCount === 1 ? "movement" : "movements"}
      </span>
      {targetRpe != null && targetRpe > 0 && <span>{t("estTarget", { rpe: targetRpe })}</span>}
    </div>
  );
}
