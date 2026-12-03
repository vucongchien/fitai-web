export const mobileKeys = {
  activeWorkout: (account?: string) => [account, "active-workout"] as const,
  activeRoadmap: (account?: string) => [account, "active-roadmap"] as const,
  roadmapDetail: (account?: string) => [account, "active-roadmap", "detail"] as const,
  profile: (account?: string) => [account, "profile"] as const,
  injuryHistory: (account?: string) => [account, "injury-history"] as const,
  generation: (account?: string) => [account, "generation"] as const,
  personalRecords: (account?: string) => [account, "personal-records"] as const,
  workoutHistory: (account?: string) => [account, "workout-history"] as const,
  session: (account: string | undefined, id: string) => [account, "workout", id] as const,
  sessionRest: (account: string | undefined, id: string) => [account, "workout-rest", id] as const,
  arenaInvite: (account: string | undefined, code: string) =>
    [account, "arena-invite", code] as const,
};
