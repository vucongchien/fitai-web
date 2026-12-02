import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState, Linking, PermissionsAndroid, View } from "react-native";

import { Action, Body, ErrorMessage } from "../ui/primitives";
import { poseModelUrl, POSE_MODEL } from "./model";
import { PoseCamera, poseRuntime, type PoseFrame } from "./native-pose";

export async function preparePose() {
  const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
  if (permission !== PermissionsAndroid.RESULTS.GRANTED)
    throw new Error("Allow camera access in Android settings to track your movement.");
  return poseRuntime.prepareModel(
    poseModelUrl(process.env.EXPO_PUBLIC_ASSET_URL),
    POSE_MODEL.sha256,
    POSE_MODEL.bytes,
  );
}

export function CameraCapture({
  modelPath,
  onFrame,
  onStop,
}: {
  modelPath: string;
  onFrame: (frame: PoseFrame) => void;
  onStop: (message: string) => void;
}) {
  const [active, setActive] = useState(false);
  const [error, setError] = useState("");
  useFocusEffect(
    useCallback(() => {
      setActive(AppState.currentState === "active");
      const subscription = AppState.addEventListener("change", (state) => {
        setActive(state === "active");
        if (state !== "active") onStop("Camera paused. Reconnect when you return to the app.");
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
          <Action
            title="Open Android settings"
            variant="secondary"
            onPress={() => {
              void Linking.openSettings();
            }}
          />
        </>
      ) : null}
      <PoseCamera
        modelPath={modelPath}
        active={active && !error}
        style={{ width: "100%", height: 360 }}
        onPose={({ nativeEvent }) => onFrame(nativeEvent)}
        onCameraError={({ nativeEvent }) => {
          setError(nativeEvent.message);
          onStop(nativeEvent.message);
        }}
      />
      <Body>
        Use the rear camera. Keep your whole body visible and the exercise area clear. Images stay
        on this device; only joint coordinates are sent.
      </Body>
    </View>
  );
}
