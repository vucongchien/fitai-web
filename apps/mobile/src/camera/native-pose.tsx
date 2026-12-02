import {
  requireNativeModule,
  requireNativeViewManager,
  type NativeModule,
} from "expo-modules-core";
import type { NativeSyntheticEvent, StyleProp, ViewStyle } from "react-native";

export type PoseFrame = {
  keypoints: { x: number; y: number; score: number }[];
  timestampMs: number;
  latencyMs: number;
  width: number;
  height: number;
};

type PoseEvents = {
  onDownloadProgress: (progress: { bytes: number; total: number }) => void;
};

type PoseModule = NativeModule<PoseEvents> & {
  prepareModel(url: string, sha256: string, bytes: number): Promise<string>;
};

export const poseRuntime = requireNativeModule<PoseModule>("FitaiPose");

export const PoseCamera = requireNativeViewManager<{
  modelPath: string;
  active: boolean;
  frontCamera?: boolean;
  videoUri?: string;
  onPose: (event: NativeSyntheticEvent<PoseFrame>) => void;
  onCameraError: (event: NativeSyntheticEvent<{ message: string }>) => void;
  onVideoEnded?: () => void;
  style?: StyleProp<ViewStyle>;
}>("FitaiPose");
