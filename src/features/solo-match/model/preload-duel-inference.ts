import { createClient } from "@connectrpc/connect";
import { createConnectTransport } from "@connectrpc/connect-web";

import {
  isInferenceResponse,
  type InferenceRequest,
} from "@/features/workout/model/inference-protocol";
import { createInferenceWorker } from "@/features/workout/model/inference-worker";
import { WorkoutExecutionService } from "@/shared/api/gen/contracts/core/workout_execution/v1/service/workout_execution_service_pb";

let runtime: Promise<void> | undefined;

function preload(request: InferenceRequest, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const worker = createInferenceWorker("fitai-inference-preload");
    const timeout = window.setTimeout(fail, timeoutMs);

    function finish() {
      window.clearTimeout(timeout);
      worker.terminate();
    }

    function fail() {
      finish();
      reject(new Error("Inference assets unavailable"));
    }

    worker.addEventListener("error", fail);
    worker.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
      if (!isInferenceResponse(data)) return;
      if (data.type === "init-failed") fail();
      if (data.type === "ready") {
        finish();
        resolve();
      }
    });
    worker.postMessage(request);
  });
}

export function preloadDuelRuntime() {
  runtime ??= preload({ type: "preload-runtime" }, 20_000).catch((error: unknown) => {
    runtime = undefined;
    throw error;
  });
  return runtime;
}

export async function preloadDuelModel(exerciseId: string) {
  const client = createClient(
    WorkoutExecutionService,
    createConnectTransport({ baseUrl: "/rpc", useBinaryFormat: true }),
  );
  const { onnxPoseUrl } = await client.getMotionSpecification({
    exerciseId,
    coachPersonality: "default",
  });
  if (onnxPoseUrl) await preload({ type: "preload-model", url: onnxPoseUrl }, 60_000);
}
