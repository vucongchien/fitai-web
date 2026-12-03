import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { Action, Body, ErrorMessage } from "../ui/primitives";
import { CameraCapture, preparePose } from "./capture";
import { FrameGate } from "./frame-gate";

export function CameraPreflight({
  onReady,
  onStop,
}: {
  onReady: (ready: boolean) => void;
  onStop?: () => void;
}) {
  const scope = useRef<AbortController | undefined>(undefined);
  const gate = useRef(new FrameGate());
  const busy = useRef(false);
  const [path, setPath] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const stop = useCallback(
    (message?: string) => {
      setPath("");
      setReady(false);
      onReady(false);
      onStop?.();
      if (message) setError(message);
    },
    [onReady, onStop],
  );
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      scope.current = controller;
      return () => {
        controller.abort();
        scope.current = undefined;
        stop();
      };
    }, [stop]),
  );
  async function prepare() {
    if (busy.current || !scope.current) return;
    const lifetime = scope.current;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const model = await preparePose();
      if (!lifetime.signal.aborted) {
        gate.current = new FrameGate();
        setPath(model);
      }
    } catch (cause) {
      if (!lifetime.signal.aborted)
        setError(cause instanceof Error ? cause.message : "Camera is unavailable.");
    } finally {
      busy.current = false;
      if (!lifetime.signal.aborted) setPending(false);
    }
  }
  return (
    <>
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      {path ? (
        <>
          <CameraCapture
            modelPath={path}
            onStop={stop}
            onFrame={(frame) => {
              const accepted = gate.current.accept(frame);
              setReady(accepted);
              onReady(accepted);
            }}
          />
          <Body>
            {ready
              ? "Camera ready. You can now enter Arena."
              : "Keep shoulders, hips and ankles visible for 2 seconds before entering Arena."}
          </Body>
        </>
      ) : (
        <Action
          title={pending ? "Preparing camera and downloading model…" : "Prepare camera for Arena"}
          disabled={pending}
          onPress={() => {
            void prepare();
          }}
        />
      )}
    </>
  );
}
