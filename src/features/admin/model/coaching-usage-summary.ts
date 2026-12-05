import type { CoachingModelUsageRow } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

export function summarizeCoachingUsage(rows: readonly CoachingModelUsageRow[]) {
  return rows.reduce(
    (sum, row) => ({
      calls: sum.calls + row.calls,
      measured: sum.measured + row.callsWithUsage,
      input: sum.input + row.inputTokens,
      output: sum.output + row.outputTokens,
    }),
    { calls: 0n, measured: 0n, input: 0n, output: 0n },
  );
}

const featureLabels = new Map([
  ["INITIATE_4_WEEK", "Tạo giáo án"],
  ["REGENERATE_PENDING", "Lập lại lịch tập"],
  ["ADAPTIVE_CYCLE", "Điều chỉnh giáo án"],
  ["SUGGEST_AD_HOC_SESSION", "Gợi ý buổi tập"],
  ["COACHING", "Coaching"],
]);

export function coachingFeatureLabel(feature: string) {
  return featureLabels.get(feature) ?? feature;
}
