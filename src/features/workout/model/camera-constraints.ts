export function workoutCameraConstraints(
  facingMode: "user" | "environment",
): MediaStreamConstraints {
  return {
    audio: false,
    video: {
      facingMode,
      frameRate: { ideal: 30 },
      height: { ideal: 720 },
      width: { ideal: 1280 },
    },
  };
}
