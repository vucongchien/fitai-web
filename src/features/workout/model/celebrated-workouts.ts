const STORAGE_KEY = "fitai:celebrated-workouts";
const MAX_REMEMBERED = 20;

function readIds(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function wasWorkoutCelebrated(sessionId: string): boolean {
  return typeof window !== "undefined" && readIds().includes(sessionId);
}

export function rememberCelebratedWorkout(sessionId: string) {
  const ids = [sessionId, ...readIds().filter((id) => id !== sessionId)];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids.slice(0, MAX_REMEMBERED)));
  } catch {
    // Storage can be blocked; the celebration may then show again.
  }
}
