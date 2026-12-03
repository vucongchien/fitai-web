import { useEffect, useState } from "react";
import { AppState, View } from "react-native";

import { Action, Body, Field } from "../ui/primitives";

const MAX_SECONDS = 14_400;
const ADD_SECONDS = 10;

function recordedSeconds(run: { at: number; seconds: number }, target: number) {
  return Math.min(target, run.seconds + Math.floor((performance.now() - run.at) / 1000));
}

export function TimedSetField({
  value,
  targetSeconds,
  onChange,
  onRunning,
  disabled,
}: {
  value: string;
  targetSeconds: number;
  onChange: (seconds: string) => void;
  onRunning: (running: boolean) => void;
  disabled: boolean;
}) {
  const [run, setRun] = useState<{ at: number; seconds: number }>();
  const [target, setTarget] = useState(() => Math.min(MAX_SECONDS, targetSeconds));
  useEffect(() => {
    if (!run) return;
    const refresh = () => {
      const seconds = recordedSeconds(run, target);
      onChange(String(seconds));
      if (seconds === target) {
        setRun(undefined);
        onRunning(false);
      }
    };
    const timer = setInterval(refresh, 250);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        refresh();
        setRun(undefined);
        onRunning(false);
      }
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [run, target, onChange, onRunning]);
  const actual = Number(value);
  const valid = Number.isInteger(actual) && actual >= 0;
  const remaining = valid ? Math.max(0, target - actual) : target;
  return (
    <View>
      <Field
        label="Actual duration (seconds)"
        keyboardType="number-pad"
        value={value}
        onChangeText={onChange}
        editable={!disabled && !run}
      />
      <Body>
        {remaining > 0
          ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")} remaining · ${target}s target`
          : "Target time reached."}
      </Body>
      <Body>
        The timer pauses when you leave the app. Review the actual duration before saving.
      </Body>
      <Action
        title={run ? "Pause timer" : "Start / resume timer"}
        variant="secondary"
        disabled={disabled || (!run && (!valid || remaining === 0))}
        onPress={() => {
          if (run) {
            onChange(String(recordedSeconds(run, target)));
            setRun(undefined);
            onRunning(false);
          } else if (valid && remaining > 0) {
            setRun({ at: performance.now(), seconds: actual });
            onRunning(true);
          }
        }}
      />
      <Action
        title="Add 10 seconds to this set"
        variant="secondary"
        disabled={disabled || target > MAX_SECONDS - ADD_SECONDS}
        onPress={() => setTarget((previous) => Math.min(MAX_SECONDS, previous + ADD_SECONDS))}
      />
      <Action
        title="Reset timer to zero"
        variant="secondary"
        disabled={disabled || !!run}
        onPress={() => onChange("0")}
      />
    </View>
  );
}
