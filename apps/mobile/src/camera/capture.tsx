import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState, Linking, PermissionsAndroid, View } from "react-native";

import { Action, Body, ErrorMessage } from "../ui/primitives";
import { poseModelUrl, POSE_MODEL } from "./model";
import { PoseCamera, poseRuntime, type PoseFrame } from "./native-pose";

export type PoseSource =
  | { kind: "camera"; facing: "front" | "rear" }
  | { kind: "video"; uri: string };

export function preparePoseModel() {
  return poseRuntime.prepareModel(
    poseModelUrl(process.env.EXPO_PUBLIC_ASSET_URL),
    POSE_MODEL.sha256,
    POSE_MODEL.bytes,
  );
}

export async function preparePose() {
  const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
  if (permission !== PermissionsAndroid.RESULTS.GRANTED)
    throw new Error("Allow camera access in Android settings to track your movement.");
  return preparePoseModel();
}

export function CameraCapture({
  modelPath,
  source,
  onFrame,
  onStop,
  onVideoEnded,
}: {
  modelPath: string;
  source?: PoseSource;
  onFrame: (frame: PoseFrame) => void;
  onStop: (message: string) => void;
  onVideoEnded?: () => void;
}) {
  const [active, setActive] = useState(false);
  const [error, setError] = useState("");
  const [mirror, setMirror] = useState(false);
  const isVideo = source?.kind === "video";
  useFocusEffect(
    useCallback(() => {
      setActive(AppState.currentState === "active");
      const subscription = AppState.addEventListener("change", (state) => {
        setActive(state === "active");
        if (state !== "active") onStop("Tracking paused. Resume when you return to the app.");
      });
      return () => {
        setActive(false);
        subscription.remove();
      };
    }, [onStop]),
  );
  return (
    <View>
      {error ? (
        <>
          <ErrorMessage>{error}</ErrorMessage>
          {!isVideo ? (
            <Action
              title="Open Android settings"
              variant="secondary"
              onPress={() => {
                void Linking.openSettings();
              }}
            />
          ) : null}
        </>
      ) : null}
      <PoseCamera
        modelPath={modelPath}
        active={active && !error}
        frontCamera={source?.kind === "camera" && source.facing === "front"}
        videoUri={isVideo ? source.uri : undefined}
        onVideoEnded={onVideoEnded}
        style={{ width: "100%", height: 360, transform: [{ scaleX: mirror ? -1 : 1 }] }}
        onPose={({ nativeEvent }) => onFrame(nativeEvent)}
        onCameraError={({ nativeEvent }) => {
          setError(nativeEvent.message);
          onStop(nativeEvent.message);
        }}
      />
      {source?.kind === "camera" ? (
        <Action
          title={mirror ? "Turn off camera mirror" : "Mirror camera preview"}
          variant="secondary"
          onPress={() => setMirror(!mirror)}
        />
      ) : null}
      <Body>
        {isVideo
          ? "The video is analyzed on this device. Review the result when playback ends."
          : "Keep your whole body visible and the exercise area clear. Images stay on this device."}
      </Body>
    </View>
  );
}
