import * as SecureStore from "expo-secure-store";

import type { MobileClients } from "../api/clients";

const key = "fitai.arena-plan.v1";
const storage = { work: Promise.resolve<unknown>(undefined) };
function serial<T>(operation: () => Promise<T>) {
  const result = storage.work.catch(() => undefined).then(operation);
  storage.work = result;
  return result;
}
function readRecord(saved: string | null): unknown {
  try {
    return saved ? JSON.parse(saved) : undefined;
  } catch {
    return;
  }
}
export async function clearArenaPlan(userId: string) {
  await serial(async () => {
    const record = readRecord(await SecureStore.getItemAsync(key));
    if (record && typeof record === "object" && "userId" in record && record.userId === userId)
      await SecureStore.deleteItemAsync(key);
  });
}
export async function arenaPlan(
  clients: MobileClients,
  userId: string,
  matchId: string,
  exerciseId: string,
  signal: AbortSignal,
) {
  const record = await serial(async () => readRecord(await SecureStore.getItemAsync(key)));
  const existing =
    record &&
    typeof record === "object" &&
    "userId" in record &&
    record.userId === userId &&
    "matchId" in record &&
    record.matchId === matchId &&
    "planId" in record &&
    typeof record.planId === "string"
      ? record.planId
      : undefined;
  const active = await clients.workouts.getActiveWorkoutSession({}, { signal });
  if (active.session && active.session.planId !== existing)
    throw new Error("Finish your current workout before entering Arena.");
  if (existing) {
    const response = await clients.coaching.getSessionPlan({ sessionPlanId: existing }, { signal });
    if (
      response.sessionPlan?.userId !== userId ||
      !response.sessionPlan.prescription?.mainExercises.some(
        (exercise) => exercise.exerciseId === exerciseId,
      )
    )
      throw new Error("Your Arena workout could not be confirmed. Reload before continuing.");
    return existing;
  }
  const response = await clients.coaching.createAdhocSessionPlan(
    { exerciseIds: [exerciseId] },
    { signal },
  );
  if (signal.aborted) throw new Error("Account changed.");
  const plan = response.sessionPlan;
  if (
    !plan?.sessionPlanId ||
    plan.userId !== userId ||
    !plan.prescription?.mainExercises.some((exercise) => exercise.exerciseId === exerciseId)
  )
    throw new Error("Your Arena workout could not be confirmed. Check your plans before retrying.");
  await serial(async () => {
    if (signal.aborted) throw new Error("Account changed.");
    await SecureStore.setItemAsync(
      key,
      JSON.stringify({ userId, matchId, planId: plan.sessionPlanId }),
    );
    if (signal.aborted) {
      await SecureStore.deleteItemAsync(key);
      throw new Error("Account changed.");
    }
  });
  return plan.sessionPlanId;
}
