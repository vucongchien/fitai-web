import { workoutCameraConstraints } from "@/features/workout/model/camera-constraints";
import { supportsInferenceWorker } from "@/features/workout/model/inference-worker";

export type DuelCameraIssue = "permission" | "missing" | "busy" | "unsupported" | "unknown";

export type DuelCameraReadiness = { ready: true } | { ready: false; reason: DuelCameraIssue };

export const DUEL_CAMERA_HELP: Record<DuelCameraIssue, string> = {
  permission: "Allow camera access in your browser or device settings, then try again.",
  missing: "No camera was found. Connect or enable a camera, then try again.",
  busy: "Your camera may be in use. Close any other tab or app using it, then try again.",
  unsupported: "Open FITAI in an up-to-date browser such as Chrome or Safari to use the camera.",
  unknown: "The camera could not start. Check your device settings and try again.",
};

export async function checkDuelCamera(): Promise<DuelCameraReadiness> {
  if (
    !supportsInferenceWorker() ||
    typeof navigator === "undefined" ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    return { ready: false, reason: "unsupported" };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia(workoutCameraConstraints("user"));
    for (const track of stream.getTracks()) track.stop();
    return { ready: true };
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    switch (name) {
      case "NotAllowedError":
      case "SecurityError":
        return { ready: false, reason: "permission" };
      case "NotFoundError":
        return { ready: false, reason: "missing" };
      case "NotReadableError":
      case "AbortError":
        return { ready: false, reason: "busy" };
      default:
        return { ready: false, reason: "unknown" };
    }
  }
}
