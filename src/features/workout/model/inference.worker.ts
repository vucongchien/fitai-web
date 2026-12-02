/// <reference lib="webworker" />

// Pose inference and Edge biomechanical referee off main thread

import { BitmapSampler, computeRoiCrop } from "@/features/workout/domain/bitmap-sampler";
import type { CroppedLetterboxedFrame, CropRect } from "@/features/workout/domain/bitmap-sampler";
import { EdgeRefereeSession } from "@/features/workout/domain/edge-referee";
import { meanBrightness, toSourceCoords } from "@/features/workout/domain/frame-sampler";
import { preloadMotionAssets } from "@/features/workout/domain/motion-asset-loader";
import type { MotionEngineEvent } from "@/features/workout/domain/motion-engine";
import { PoseFilter } from "@/features/workout/domain/one-euro-filter";
import {
  decodeHeatmap,
  decodeSimcc,
  decodeYoloPoseMulti,
  MODEL_IO,
  normaliseFrame,
  normaliseFrameRgb01,
} from "@/features/workout/domain/onnx-decode";
import {
  calibrationDistance,
  calibrationHint,
  calibrationLighting,
  isPoseUsable,
  KEYPOINT_NAMES,
} from "@/features/workout/domain/pose-metrics";
import type { Keypoint, Pose } from "@/features/workout/domain/pose-metrics";
import { parseMotionRule } from "@/features/workout/domain/rule-parser";
import { freshAccumulator, summarise } from "@/features/workout/domain/set-telemetry";
import type { Accumulator } from "@/features/workout/domain/set-telemetry";
import {
  CandidateTarget,
  IoUTracker,
  normalizeL2,
  UserTargetTracker,
} from "@/features/workout/domain/target-tracker";
import { INFERENCE_WASM_PATH } from "@/features/workout/model/inference-config";
import type {
  InferenceMode,
  InferenceRequest,
  InferenceResponse,
} from "@/features/workout/model/inference-protocol";
import type {
  AppLocale,
  CoachingStyle,
  MotionSpec,
} from "@/features/workout/model/live-session.types";

type OrtModule = typeof import("onnxruntime-web");
type OrtSession = Awaited<ReturnType<OrtModule["InferenceSession"]["create"]>>;

const MODEL_CACHE = "fitai-motion-models-v1";
const DARK_FRAME_LIMIT = 60;

const scope = self as unknown as DedicatedWorkerGlobalScope;

let ort: OrtModule | null = null;
let poseSession: OrtSession | null = null;
let sampler: BitmapSampler | null = null;
let poseFilter: PoseFilter | null = null;
let mode: InferenceMode = "idle";
let accumulator: Accumulator = freshAccumulator();
let darkFrames = 0;
let inputBuffer: Float32Array | null = null;
let prevPoseKeypoints: Keypoint[] | null = null;
let isYoloPoseModel = false;
let activeInputWidth = MODEL_IO.inputWidth;
let activeInputHeight = MODEL_IO.inputHeight;
let activeInputName = MODEL_IO.poseInputName;

let reidSession: OrtSession | null = null;
let reidInputName = "input";
let reidCanvas: OffscreenCanvas | null = null;
let reidCtx: OffscreenCanvasRenderingContext2D | null = null;
let reidInputBuffer: Float32Array | null = null;
const userTracker = new UserTargetTracker(30, 0.65, 45);
const iouTracker = new IoUTracker(30, 0.3);
let frameCounter = 0;

let activeSpec: MotionSpec | null = null;
let activeLang: AppLocale = "vi";
let activeStyle: CoachingStyle = "normal";
let edgeReferee: EdgeRefereeSession | null = null;
let refereeInitPromise: Promise<void> | null = null;

function post(response: InferenceResponse): void {
  scope.postMessage(response);
}

function emit(event: MotionEngineEvent): void {
  post({ event, type: "event" });
}

async function fetchModel(url: string): Promise<ArrayBuffer> {
  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(MODEL_CACHE);
      const hit = await cache.match(url);
      if (hit) {
        return await hit.arrayBuffer();
      }
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Model fetch failed: ${response.status}`);
      }
      await cache.put(url, response.clone());
      return await response.arrayBuffer();
    } catch {
      // Fall through to plain fetch
    }
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Model fetch failed: ${response.status}`);
  }
  return await response.arrayBuffer();
}

async function initEdgeReferee(spec: MotionSpec | null): Promise<void> {
  if (!spec || !spec.localRulesUrl) {
    edgeReferee = null;
    return;
  }

  const { dialogue: rawDialogue, rule: rawRule } = await preloadMotionAssets({
    dialogueUrl: spec.dialogueEngineUrl,
    exerciseId: spec.exerciseId,
    mode: "ai",
    rulesUrl: spec.localRulesUrl,
  });

  if (!rawRule) {
    edgeReferee = null;
    return;
  }

  const motionRule = parseMotionRule(
    spec.exerciseId,
    rawRule,
    rawDialogue,
    spec.recommendedCameraAngle || "auto",
    activeLang,
  );
  edgeReferee = new EdgeRefereeSession(motionRule, {
    cameraAngle: spec.recommendedCameraAngle || "auto",
    lang: activeLang,
    style: activeStyle,
  });
}

async function extractReidEmbedding(
  samplerCanvas: OffscreenCanvas,
  bbox: { x1: number; y1: number; w: number; h: number },
): Promise<Float32Array | null> {
  if (!reidSession || !reidCtx) {
    return null;
  }
  const cX = Math.max(0, Math.min(640 - 10, bbox.x1));
  const cY = Math.max(0, Math.min(640 - 10, bbox.y1));
  const cW = Math.max(10, Math.min(640 - cX, bbox.w));
  const cH = Math.max(10, Math.min(640 - cY, bbox.h));

  if (cW < 15 || cH < 15) {
    return null;
  }

  reidCtx.drawImage(samplerCanvas, cX, cY, cW, cH, 0, 0, 128, 256);
  const imgData = reidCtx.getImageData(0, 0, 128, 256);
  const raw = imgData.data;
  const pixels = 128 * 256;
  reidInputBuffer ??= new Float32Array(pixels * 3);

  const mean = [0.485, 0.456, 0.406];
  const std = [0.229, 0.224, 0.225];
  const inv255 = 1 / 255;

  for (let i = 0; i < pixels; i += 1) {
    const offset = i * 4;
    reidInputBuffer[i] = (raw[offset]! * inv255 - mean[0]!) / std[0]!;
    reidInputBuffer[pixels + i] = (raw[offset + 1]! * inv255 - mean[1]!) / std[1]!;
    reidInputBuffer[pixels * 2 + i] = (raw[offset + 2]! * inv255 - mean[2]!) / std[2]!;
  }

  try {
    const tensor = new ort!.Tensor("float32", reidInputBuffer, [1, 3, 256, 128]);
    const out = await reidSession.run({ [reidInputName]: tensor });
    const feat = Object.values(out)[0]?.data as Float32Array;
    if (!feat || feat.length === 0) {
      return null;
    }
    return normalizeL2(feat);
  } catch (err) {
    console.warn("[AI Worker] Re-ID inference error:", err);
    return null;
  }
}

async function init(next: MotionSpec, wasmPaths: string): Promise<void> {
  activeSpec = next;
  ort = await import("onnxruntime-web/all");
  ort.env.wasm.wasmPaths = wasmPaths;
  ort.env.wasm.numThreads = 1;

  // REAL FLOW: strictly require model URL from backend, commented out local fallback
  const poseModelUrl = next.onnxPoseUrl || ""; // /* fallback: "/models/halpe_best.onnx" */
  if (!poseModelUrl) {
    console.error(
      "[AI Worker] ERROR: onnxPoseUrl is missing from backend MotionSpec! (Real flow requires S3 / remote model URL).",
    );
    throw new Error(
      "[AI Worker] onnxPoseUrl is empty. Real flow requires a valid model URL from backend / S3.",
    );
  }
  console.info(
    `[AI Worker] Loading Pose Model from: ${poseModelUrl} (${
      poseModelUrl.startsWith("http") ? "Remote / S3" : "Local asset"
    })`,
  );
  const skeletonBuffer = await fetchModel(poseModelUrl);

  for (const ep of ["webgpu", "webgl", "wasm"] as const) {
    try {
      poseSession = await ort.InferenceSession.create(skeletonBuffer, {
        executionProviders: [ep],
      });
      break;
    } catch {
      // Fallback to next execution provider
    }
  }
  if (!poseSession) {
    poseSession = await ort.InferenceSession.create(skeletonBuffer, {
      executionProviders: ["wasm"],
    });
  }

  // Load Re-ID detector session if onnxReidUrl is provided
  const reidModelUrl = next.onnxReidUrl || "";
  if (reidModelUrl) {
    console.info(
      `[AI Worker] Loading Re-ID Model from: ${reidModelUrl} (${
        reidModelUrl.startsWith("http") ? "Remote / S3" : "Local asset"
      })`,
    );
    try {
      const detectorBuffer = await fetchModel(reidModelUrl);
      for (const ep of ["webgpu", "webgl", "wasm"] as const) {
        try {
          reidSession = await ort.InferenceSession.create(detectorBuffer, {
            executionProviders: [ep],
          });
          break;
        } catch {
          // Fallback to next EP
        }
      }
      if (!reidSession) {
        reidSession = await ort.InferenceSession.create(detectorBuffer, {
          executionProviders: ["wasm"],
        });
      }
      reidInputName = reidSession.inputNames?.[0] ?? "input";
    } catch (err) {
      console.warn("[AI Worker] Failed to load Re-ID detector model:", err);
      reidSession = null;
    }
  } else {
    console.warn(
      "[AI Worker] onnxReidUrl is empty in backend MotionSpec. Re-ID tracking is disabled (single-detection only).",
    );
  }

  reidCanvas = new OffscreenCanvas(128, 256);
  reidCtx = reidCanvas.getContext("2d", { willReadFrequently: true });
  if (reidCtx) {
    reidCtx.imageSmoothingEnabled = true;
    reidCtx.imageSmoothingQuality = "high";
  }

  userTracker.reset();
  iouTracker.reset();
  frameCounter = 0;

  const firstInputName = poseSession.inputNames?.[0] ?? MODEL_IO.poseInputName;
  activeInputName = firstInputName;
  isYoloPoseModel =
    firstInputName === MODEL_IO.yoloInputName ||
    poseSession.outputNames?.includes("output0") ||
    poseModelUrl.toLowerCase().includes("yolo") ||
    poseModelUrl.toLowerCase().includes("halpe");

  activeInputWidth = isYoloPoseModel ? MODEL_IO.yoloInputWidth : MODEL_IO.inputWidth;
  activeInputHeight = isYoloPoseModel ? MODEL_IO.yoloInputHeight : MODEL_IO.inputHeight;
  inputBuffer = null;

  sampler = new BitmapSampler(activeInputWidth, activeInputHeight);
  poseFilter = new PoseFilter(KEYPOINT_NAMES.length, 2.5, 0.04, 1.0);
}

async function inferPose(frame: CroppedLetterboxedFrame): Promise<Pose | null> {
  if (!ort || !poseSession) {
    return null;
  }
  frameCounter += 1;

  try {
    inputBuffer ??= new Float32Array(activeInputWidth * activeInputHeight * 3);
    const input = isYoloPoseModel
      ? normaliseFrameRgb01(frame, inputBuffer)
      : normaliseFrame(frame, inputBuffer);
    const tensor = new ort.Tensor("float32", input, [1, 3, activeInputHeight, activeInputWidth]);
    const output = await poseSession.run({ [activeInputName]: tensor });

    let decodedPoints: { x: number; y: number; score: number }[] | null = null;

    if (isYoloPoseModel) {
      const yoloOut = output["output0"] ?? Object.values(output)[0];
      if (!yoloOut) {
        return null;
      }
      const numChannels = Number(yoloOut.dims?.[1] ?? 56);
      const numAnchors = Number(yoloOut.dims?.[2] ?? 8400);

      const detectedPersons = decodeYoloPoseMulti(
        yoloOut.data as Float32Array,
        numChannels,
        numAnchors,
        KEYPOINT_NAMES.length,
        0.25,
        0.45,
        5,
      );

      if (detectedPersons.length === 0) {
        userTracker.processFrame([], frameCounter);
        prevPoseKeypoints = null;
        return null;
      }

      // Track bounding boxes with IoU tracker to obtain stable track IDs
      const trackedBoxes = iouTracker.update(detectedPersons.map((p) => p.bbox));

      // Extract Re-ID embeddings for candidates (up to top 3)
      const candidateTargets: CandidateTarget[] = [];
      const samplerCanvas = sampler?.getCanvas();

      for (let i = 0; i < detectedPersons.length; i += 1) {
        const p = detectedPersons[i]!;
        const trackId = trackedBoxes[i]?.trackId ?? i + 1;
        let embedding: Float32Array | null = null;

        if (samplerCanvas && reidSession && i < 3) {
          embedding = await extractReidEmbedding(samplerCanvas, p.bbox);
        }

        candidateTargets.push({
          bbox: p.bbox,
          embedding,
          index: i,
          trackId,
        });
      }

      // Execute UserTargetTracker logic (Locking, Re-ID verification, 45-frame timeout, EMA)
      const trackingResult = userTracker.processFrame(candidateTargets, frameCounter);

      if (trackingResult.targetIndex !== null && detectedPersons[trackingResult.targetIndex]) {
        decodedPoints = detectedPersons[trackingResult.targetIndex]!.keypoints;
      } else {
        // Target lost / stranger rejected -> do not emit stranger's pose!
        prevPoseKeypoints = null;
        return null;
      }
    } else {
      const [xName, yName] = MODEL_IO.poseOutputNames;
      const simccX = xName ? output[xName] : undefined;
      const simccY = yName ? output[yName] : undefined;

      if (simccX && simccY) {
        decodedPoints = decodeSimcc(
          simccX.data as Float32Array,
          simccY.data as Float32Array,
          KEYPOINT_NAMES.length,
        );
      } else {
        const single = Object.values(output)[0];
        if (!single) {
          return null;
        }
        const { dims } = single;
        const mapHeight = Number(dims[2] ?? 64);
        const mapWidth = Number(dims[3] ?? 48);
        decodedPoints = decodeHeatmap(
          single.data as Float32Array,
          KEYPOINT_NAMES.length,
          mapWidth,
          mapHeight,
          activeInputWidth / mapWidth,
          activeInputHeight / mapHeight,
        );
      }
    }

    if (!decodedPoints) {
      return null;
    }

    const rawKeypoints: Keypoint[] = decodedPoints.map((point) => {
      const mapped = toSourceCoords(point.x, point.y, frame);
      if (frame.cropOffset) {
        mapped.x += frame.cropOffset.x;
        mapped.y += frame.cropOffset.y;
      }
      return { score: point.score, x: mapped.x, y: mapped.y };
    });

    poseFilter ??= new PoseFilter(KEYPOINT_NAMES.length, 2.5, 0.04, 1.0);
    const keypoints = poseFilter.filter(rawKeypoints, performance.now());
    prevPoseKeypoints = keypoints;

    const score = keypoints.reduce((total, point) => total + point.score, 0) / keypoints.length;
    return {
      keypoints,
      score,
      sourceHeight: frame.sourceHeight,
      sourceWidth: frame.sourceWidth,
    };
  } catch (error) {
    console.warn("[AI Worker] inferPose execution error:", error);
    return null;
  }
}

async function runCalibration(frame: CroppedLetterboxedFrame): Promise<void> {
  const lighting = calibrationLighting(meanBrightness(frame.data));
  const pose =
    lighting === "ok" || isYoloPoseModel ? await inferPose(frame).catch(() => null) : null;
  const distance = pose ? calibrationDistance(pose, frame.sourceHeight) : ("unknown" as const);
  emit({ pose, type: "pose" });
  emit({
    distance,
    hint: calibrationHint(distance, lighting, activeLang),
    lighting,
    ready: lighting === "ok" && distance === "ok",
    type: "calibration",
  });
}

async function runSetFrame(frame: CroppedLetterboxedFrame): Promise<void> {
  accumulator.totalFrames += 1;

  if (calibrationLighting(meanBrightness(frame.data)) === "low" && !isYoloPoseModel) {
    darkFrames += 1;
    if (darkFrames > DARK_FRAME_LIMIT) {
      mode = "idle";
      emit({ reason: "low-light", type: "fallback" });
    }
    return;
  }

  darkFrames = 0;
  const pose = await inferPose(frame).catch(() => null);

  if (pose && isPoseUsable(pose)) {
    accumulator.validFrames += 1;
  } else {
    prevPoseKeypoints = null;
    if (calibrationLighting(meanBrightness(frame.data)) === "low") {
      darkFrames += 1;
      if (darkFrames > DARK_FRAME_LIMIT) {
        mode = "idle";
        emit({ reason: "low-light", type: "fallback" });
      }
    }
  }

  emit({ pose, type: "pose" });

  if (refereeInitPromise) {
    await refereeInitPromise;
  }

  if (edgeReferee && pose && isPoseUsable(pose)) {
    const update = edgeReferee.processKeypoints(
      pose.keypoints,
      performance.now(),
      activeSpec?.recommendedCameraAngle,
      frame.sourceWidth,
      frame.sourceHeight,
      true,
    );

    for (const err of update.newFormErrors) {
      emit({
        code: err.code,
        message: err.message,
        metric: err.metric,
        severity: err.severity,
        source: err.source,
        type: "form-error",
      });
    }

    if (update.repCompleted) {
      emit({
        count: update.repCompleted.count,
        counted: update.repCompleted.counted,
        romPercentage: update.repCompleted.romPercentage,
        type: "rep",
      });
    }

    emit({
      angle: Math.round(update.currentAngle),
      detectedErrors: update.detectedErrors,
      endDeg: update.endDeg,
      frameIndex: update.frameIndex,
      metricName: update.metricName,
      phase: update.repPhase.toLowerCase(),
      repCount: update.repCount,
      rom: update.rom,
      startDeg: update.startDeg,
      type: "metrics",
    });
  }
}

async function handleMessage(request: InferenceRequest): Promise<void> {
  switch (request.type) {
    case "preload-runtime":
    case "preload-model": {
      try {
        if (request.type === "preload-runtime") {
          await Promise.all([
            import("onnxruntime-web/all"),
            fetch(`${INFERENCE_WASM_PATH}ort-wasm-simd-threaded.jsep.wasm`).then(
              async (response) => {
                if (!response.ok) throw new Error("ONNX runtime unavailable");
                await response.arrayBuffer();
              },
            ),
          ]);
        } else {
          await fetchModel(request.url);
        }
        post({ type: "ready" });
      } catch (error) {
        post({
          type: "init-failed",
          message: error instanceof Error ? error.message : "Inference assets unavailable",
        });
      }
      return;
    }

    case "init": {
      try {
        if (request.lang) {
          activeLang = request.lang;
        }
        if (request.style) {
          activeStyle = request.style;
        }
        await init(request.spec, request.wasmPaths);
        post({ type: "ready" });
      } catch (error) {
        post({
          message: error instanceof Error ? error.message : "Pose model unavailable",
          type: "init-failed",
        });
      }
      return;
    }

    case "config": {
      if (request.lang) {
        activeLang = request.lang;
        edgeReferee?.setLang(request.lang);
      }
      if (request.style) {
        activeStyle = request.style;
        edgeReferee?.setStyle(request.style);
      }
      return;
    }

    case "mode": {
      mode = request.mode;
      if (request.spec) {
        activeSpec = request.spec;
      }
      if (request.lang) {
        activeLang = request.lang;
      }
      if (request.style) {
        activeStyle = request.style;
      }
      if (request.mode === "set") {
        accumulator = freshAccumulator();
        darkFrames = 0;
        prevPoseKeypoints = null;
        userTracker.reset();
        iouTracker.reset();
        frameCounter = 0;
        poseFilter?.reset();
        refereeInitPromise = initEdgeReferee(activeSpec);
      } else if (request.mode === "idle") {
        prevPoseKeypoints = null;
        userTracker.reset();
        iouTracker.reset();
        frameCounter = 0;
        poseFilter?.reset();
        edgeReferee = null;
        refereeInitPromise = null;
      }
      return;
    }

    case "frame": {
      try {
        let crop: CropRect | null = null;
        if (mode === "set" && prevPoseKeypoints && !isYoloPoseModel) {
          crop = computeRoiCrop(prevPoseKeypoints, request.bitmap.width, request.bitmap.height);
        }

        const frame = sampler?.grab(request.bitmap, crop) ?? null;
        if (frame) {
          if (mode === "calibration") {
            await runCalibration(frame);
          } else if (mode === "set") {
            await runSetFrame(frame);
          }
        } else {
          request.bitmap.close?.();
        }
      } catch (err) {
        console.error("[AI Worker] Frame inference error:", err);
      } finally {
        post({ type: "frame-done" });
      }
      return;
    }

    case "stop-set": {
      mode = "idle";
      prevPoseKeypoints = null;
      userTracker.reset();
      iouTracker.reset();
      frameCounter = 0;
      poseFilter?.reset();
      if (refereeInitPromise) {
        await refereeInitPromise.catch(() => {});
        refereeInitPromise = null;
      }
      const baseTelemetry = summarise(accumulator);
      const telemetry = edgeReferee
        ? edgeReferee.buildSetTelemetry(baseTelemetry.validFrameRatio)
        : baseTelemetry;
      edgeReferee = null;
      post({ telemetry, type: "telemetry" });
      return;
    }
  }
}

let messageQueue = Promise.resolve();

scope.addEventListener("message", (message: MessageEvent<InferenceRequest>) => {
  const request = message.data;
  messageQueue = messageQueue
    .then(() => handleMessage(request))
    .catch((err) => {
      console.error("[AI Worker] Unhandled message queue error:", err);
    });
});
