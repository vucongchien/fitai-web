"use client";

import { useTranslations } from "next-intl";

export function ExerciseMetaRow({
  currentSet,
  name,
  recommendedAngle,
  target,
  totalSets,
}: {
  name: string;
  recommendedAngle?: string;
  target: string;
  currentSet: number;
  totalSets: number;
}) {
  const t = useTranslations("live");

  let angleLabel: string | null = null;
  if (recommendedAngle) {
    const lower = recommendedAngle.toLowerCase().trim();
    if (lower === "side") {
      angleLabel = t("live.meta.sideView");
    } else if (lower === "front") {
      angleLabel = t("live.meta.frontView");
    } else if (lower.includes("45")) {
      angleLabel = t("live.meta.angle45View");
    } else {
      angleLabel = t("live.meta.customView", { angle: recommendedAngle });
    }
  }

  return (
    <div className="live-meta">
      <div className="live-meta__top">
        <p className="live-meta__name">
          <span>{name}</span>
          {angleLabel ? <span className="live-meta__angle-badge">({angleLabel})</span> : null}
        </p>

        <p className="live-meta__sets">
          <span className="live-meta__sets-current">{currentSet}</span>
          <span className="live-meta__sets-total">
            {" / "}
            {totalSets}{" "}
            {totalSets === 1 ? t("live.meta.setSingular") : t("live.meta.setPlural")}
          </span>
        </p>
      </div>

      <p className="live-meta__target">{target}</p>
    </div>
  );
}
