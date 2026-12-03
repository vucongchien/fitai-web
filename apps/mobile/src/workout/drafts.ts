import { openDatabaseAsync } from "expo-sqlite";

import { SqliteDraftStore } from "./draft-store";

export const workoutDrafts = new SqliteDraftStore(() =>
  openDatabaseAsync("fitai-workout-drafts-v1.db"),
);
