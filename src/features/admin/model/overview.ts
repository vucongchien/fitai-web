import { summarizeCoachingUsage } from "@/features/admin/model/coaching-usage-summary";
import type { CoachingModelUsageRow } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

export const OVERVIEW_USAGE_DAYS = 7;

const vietnamDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
const dayMs = 86_400_000;
const defaultFeatures = ["INITIATE_4_WEEK", "SUGGEST_AD_HOC_SESSION", "ADAPTIVE_CYCLE"];

function tokenCount(usage: ReturnType<typeof summarizeCoachingUsage>) {
  return usage.calls > 0n && usage.measured === 0n ? null : usage.input + usage.output;
}

function dailyPoints(rows: readonly CoachingModelUsageRow[], dates: readonly string[]) {
  const byDay = Map.groupBy(rows, (row) => row.day);
  return dates.map((date) => {
    const count = tokenCount(summarizeCoachingUsage(byDay.get(date) ?? []));
    return {
      label: `${date.slice(8)}/${date.slice(5, 7)}`,
      value: count === null ? null : Number(count),
    };
  });
}

export function getOverviewUsage(rows: readonly CoachingModelUsageRow[], now: Date) {
  const totals = summarizeCoachingUsage(rows);
  const today = Date.parse(`${vietnamDate.format(now)}T00:00:00Z`);
  const dates = Array.from({ length: OVERVIEW_USAGE_DAYS }, (_, index) =>
    new Date(today - (OVERVIEW_USAGE_DAYS - 1 - index) * dayMs).toISOString().slice(0, 10),
  );
  const byFeature = Map.groupBy(rows, (row) => row.feature);
  const ranked = Array.from(byFeature, ([feature, values]) => ({
    feature,
    tokens: tokenCount(summarizeCoachingUsage(values)),
  })).sort((a, b) => {
    const left = a.tokens ?? -1n;
    const right = b.tokens ?? -1n;
    return left === right ? a.feature.localeCompare(b.feature) : left > right ? -1 : 1;
  });
  const unused = defaultFeatures
    .filter((feature) => !byFeature.has(feature))
    .map((feature) => ({ feature, tokens: 0n }));
  const features = [...ranked, ...unused].slice(0, 3).map(({ feature, tokens }) => ({
    feature,
    tokens,
    points: dailyPoints(byFeature.get(feature) ?? [], dates),
  }));

  return {
    calls: totals.calls,
    measured: totals.measured,
    tokens: totals.input + totals.output,
    totalPoints: dailyPoints(rows, dates),
    features,
  };
}
