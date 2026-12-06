"use client";

import { Check } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { usageFeatureLabel } from "@/features/admin/model/model-usage";
import type { getOverviewDailyUsage, getOverviewUsage } from "@/features/admin/model/overview";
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
const nutritionLineStyle = {
  color: "var(--color-text-muted)",
  dash: "14 5",
  borderStyle: "dashed",
} as const;

type DailyUsage = ReturnType<typeof getOverviewDailyUsage>;

export function OverviewUsageChart({
  coaching,
  nutrition,
}: {
  coaching: ReturnType<typeof getOverviewUsage> | null;
  nutrition: DailyUsage | null;
}) {
  const t = useTranslations("common.admin.overview");
  const locale = useLocale();
  const numbers = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const [hidden, setHidden] = useState<readonly string[]>([]);
  const calls = (coaching?.calls ?? 0n) + (nutrition?.calls ?? 0n);
  const measured = (coaching?.measured ?? 0n) + (nutrition?.measured ?? 0n);
  const lines = [
    ...(coaching && coaching.calls > 0n
      ? [
          {
            id: "coaching",
            label: t("coachingTokens"),
            tokens: coaching.measured > 0n ? coaching.tokens : null,
            points: coaching.totalPoints,
            ...totalLineStyle,
          },
          ...coaching.features.map(({ feature, tokens, points }, index) => ({
            id: `feature:${feature}`,
            label: usageFeatureLabel(feature),
            tokens,
            points,
            ...lineStyles[index],
          })),
        ]
      : []),
    ...(nutrition && nutrition.calls > 0n
      ? [
          {
            id: "nutrition",
            label: "Dinh dưỡng",
            tokens: nutrition.measured > 0n ? nutrition.tokens : null,
            points: nutrition.totalPoints,
            ...nutritionLineStyle,
          },
        ]
      : []),
  ];
  const selected = lines.filter(({ id }) => !hidden.includes(id));
  const emptyMessage =
    calls === 0n
      ? "Chưa ghi nhận lượt gọi AI."
      : measured === 0n
        ? "Chưa có lượt gọi trả số liệu token."
        : "Chọn một đường để xem biểu đồ.";

  return (
    <>
      {measured > 0n && (
        <div role="group" aria-label={t("toggleSeries")} className="flex flex-wrap gap-2">
          {lines.map(({ id, label, tokens, color, borderStyle }) => {
            const visible = !hidden.includes(id);
            return (
              <Button
                key={id}
                type="button"
                variant={visible ? "secondary" : "quiet"}
                aria-pressed={visible}
                onClick={() => {
                  setHidden((previous) =>
                    previous.includes(id)
                      ? previous.filter((item) => item !== id)
                      : [...previous, id],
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
                    {tokens === null ? "—" : numbers.format(tokens)}
                    <span className="sr-only"> {t("tokenUnit")}</span>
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
          ariaLabel="Token Coaching và Dinh dưỡng theo ngày"
          emptyMessage={emptyMessage}
          height={230}
          series={measured > 0n ? selected : []}
        />
      </div>
    </>
  );
}
