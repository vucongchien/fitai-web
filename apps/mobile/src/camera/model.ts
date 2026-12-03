import { requireServerUrl } from "../api/clients";

export const POSE_MODEL = {
  version: "yolo11n-coco17-640-v1",
  keypointLayout: "coco17",
  inputSize: 640,
  path: "/models/yolo11n-pose.onnx",
  bytes: 11_853_517,
  sha256: "c6c3b1ea304ed538ff89e321d301e938045daa815f56c683f920bf8cc7b3849f",
} as const;

export function poseModelUrl(assetBaseUrl: string | undefined): string {
  return new URL(POSE_MODEL.path, requireServerUrl(assetBaseUrl, "Asset URL")).href;
}
