import { openDatabaseAsync } from "expo-sqlite";

import { CameraCheckpointStore } from "./camera-checkpoint-store";

export const cameraCheckpoints = new CameraCheckpointStore(() =>
  openDatabaseAsync("fitai-camera-checkpoints-v1.db"),
);
