import type { CoachingModelUsageRow } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

export type ModelUsageRow = Pick<
  CoachingModelUsageRow,
  "day" | "model" | "feature" | "calls" | "callsWithUsage" | "inputTokens" | "outputTokens"
>;

export const usageModules = { coaching: "Coaching", nutrition: "Dinh dưỡng" } as const;
export type UsageModule = keyof typeof usageModules;

export function summarizeModelUsage(rows: readonly ModelUsageRow[]) {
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
  ["DAILY_4_MEALS", "Tạo thực đơn"],
  ["PANTRY_RECIPE", "Điều chỉnh theo nguyên liệu"],
  ["ESTIMATE_NUTRIENT", "Ước tính dinh dưỡng món ăn"],
  ["NUTRITION_INSIGHT", "Phân tích dinh dưỡng"],
  ["NUTRITION", "Dinh dưỡng"],
]);

export function usageFeatureLabel(feature: string) {
  return featureLabels.get(feature) ?? feature;
}
