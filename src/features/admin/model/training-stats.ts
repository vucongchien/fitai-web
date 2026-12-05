import type { TrainingDayStats } from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

export type TrainingStatsRange = 7 | 30;

type SessionCounts = Pick<TrainingDayStats, "completed" | "aborted" | "anomalous" | "inProgress">;

export function getTrainingSessionTotals(days: readonly SessionCounts[]) {
  const counts = days.reduce(
    (sum, day) => ({
      completed: sum.completed + day.completed,
      aborted: sum.aborted + day.aborted,
      anomalous: sum.anomalous + day.anomalous,
      inProgress: sum.inProgress + day.inProgress,
    }),
    { completed: 0n, aborted: 0n, anomalous: 0n, inProgress: 0n },
  );
  return { ...counts, total: getFinalizedTrainingCount(counts) + counts.inProgress };
}

export function getTrainingCompletionRate(counts: SessionCounts): number | null {
  const finalized = getFinalizedTrainingCount(counts);
  return finalized === 0n ? null : Number(counts.completed) / Number(finalized);
}

function getFinalizedTrainingCount(counts: SessionCounts) {
  return counts.completed + counts.aborted + counts.anomalous;
}
