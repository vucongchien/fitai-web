import { type ModelUsageRow, summarizeModelUsage } from "@/features/admin/model/model-usage";

export const OVERVIEW_USAGE_DAYS = 7;

const vietnamDate = new Intl["DateTimeFormat"]("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
const dayMs = 86_400_000;

function tokenCount(usage: ReturnType<typeof summarizeModelUsage>) {
  return usage.calls > 0n && usage.measured === 0n ? null : usage.input + usage.output;
}

function dailyPoints(rows: readonly ModelUsageRow[], dates: readonly string[]) {
  const byDay = Map.groupBy(rows, (row) => row.day);
  return dates.map((date) => {
    const count = tokenCount(summarizeModelUsage(byDay.get(date) ?? []));
    return {
      label: `${date.slice(8)}/${date.slice(5, 7)}`,
      value: count === null ? null : Number(count),
    };
  });
}

function overviewDates(now: Date) {
  const today = Date.parse(`${vietnamDate.format(now)}T00:00:00Z`);
  return Array.from({ length: OVERVIEW_USAGE_DAYS }, (_, index) =>
    new Date(today - (OVERVIEW_USAGE_DAYS - 1 - index) * dayMs).toISOString().slice(0, 10),
  );
}

function dailyUsage(rows: readonly ModelUsageRow[], dates: readonly string[]) {
  const totals = summarizeModelUsage(rows);
  return {
    ...totals,
    tokens: totals.input + totals.output,
    totalPoints: dailyPoints(rows, dates),
  };
}

export function getOverviewDailyUsage(rows: readonly ModelUsageRow[], now: Date) {
  return dailyUsage(rows, overviewDates(now));
}

export function getOverviewUsage(rows: readonly ModelUsageRow[], now: Date) {
  const dates = overviewDates(now);
  const byFeature = Map.groupBy(rows, (row) => row.feature);
  const ranked = Array.from(byFeature, ([feature, values]) => ({
    feature,
    tokens: tokenCount(summarizeModelUsage(values)),
  })).sort((a, b) => {
    const left = a.tokens ?? -1n;
    const right = b.tokens ?? -1n;
    return left === right ? a.feature.localeCompare(b.feature) : left > right ? -1 : 1;
  });
  const features = ranked.slice(0, 3).map(({ feature, tokens }) => ({
    feature,
    tokens,
    points: dailyPoints(byFeature.get(feature) ?? [], dates),
  }));

  return { ...dailyUsage(rows, dates), features };
}
