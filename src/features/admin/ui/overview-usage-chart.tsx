"use client";

import { Check } from "lucide-react";
import { useState } from "react";

import { coachingFeatureLabel } from "@/features/admin/model/coaching-usage-summary";
import type { getOverviewUsage } from "@/features/admin/model/overview";
import { Button } from "@/shared/ui/button";
import { TrendLinesChart } from "@/shared/ui/charts/trend-line-chart";

const lineStyles = [
  { color: "var(--color-action)", borderStyle: "solid" },
  { color: "var(--color-recovery)", dash: "7 4", borderStyle: "dashed" },
  { color: "var(--color-effort)", dash: "2 4", borderStyle: "dotted" },
] as const;
const totalLineStyle = {
  color: "var(--color-text)",
  dash: "10 4 2 4",
  borderStyle: "dashed",
} as const;
const numbers = new Intl.NumberFormat("vi-VN");

type Usage = ReturnType<typeof getOverviewUsage>;

export function OverviewUsageChart({ calls, measured, tokens, totalPoints, features }: Usage) {
  const [hidden, setHidden] = useState<readonly (string | null)[]>([]);
  const lines = [
    { feature: null, label: "Tổng token", tokens, points: totalPoints, ...totalLineStyle },
    ...features.map((feature, index) => ({
      ...feature,
      ...lineStyles[index],
      label: coachingFeatureLabel(feature.feature),
    })),
  ];
  const selected = lines.filter(({ feature }) => !hidden.includes(feature));
  const emptyMessage =
    calls === 0n
      ? "Chưa ghi nhận lượt gọi Coaching."
      : measured === 0n
        ? "Chưa có lượt gọi trả số liệu token."
        : "Chọn một đường để xem biểu đồ.";

  return (
    <>
      {measured > 0n && (
        <div role="group" aria-label="Hiện hoặc ẩn đường biểu đồ" className="flex flex-wrap gap-2">
          {lines.map(({ feature, label, tokens: lineTokens, color, borderStyle }) => {
            const visible = !hidden.includes(feature);
            return (
              <Button
                key={feature === null ? "total" : `feature:${feature}`}
                type="button"
                variant={visible ? "secondary" : "quiet"}
                aria-pressed={visible}
                onClick={() => {
                  setHidden((previous) =>
                    previous.includes(feature)
                      ? previous.filter((item) => item !== feature)
                      : [...previous, feature],
                  );
                }}
              >
                <span className="inline-flex items-center gap-2 text-xs sm:text-sm">
                  <span
                    aria-hidden="true"
                    className="w-4 border-t-2"
                    style={{ borderTopColor: color, borderTopStyle: borderStyle }}
                  />
                  {label}
                  <span className="text-[var(--color-text-muted)] tabular-nums">
                    {lineTokens === null ? "—" : numbers.format(lineTokens)}
                    <span className="sr-only"> token</span>
                  </span>
                  <Check aria-hidden="true" className={visible ? "size-3" : "invisible size-3"} />
                </span>
              </Button>
            );
          })}
        </div>
      )}
      <div className="mt-3">
        <TrendLinesChart
          ariaLabel="Tổng token Coaching và token theo tính năng từng ngày"
          emptyMessage={emptyMessage}
          height={230}
          series={measured > 0n ? selected : []}
        />
      </div>
    </>
  );
}
