import { useEffect, useState } from "react";
import { AppState, View } from "react-native";

import { Action, Body, Field } from "../ui/primitives";

export function TimedSetField({
  value,
  onChange,
  onRunning,
  disabled,
}: {
  value: string;
  onChange: (seconds: string) => void;
  onRunning: (running: boolean) => void;
  disabled: boolean;
}) {
  const [run, setRun] = useState<{ at: number; seconds: number }>();
  useEffect(() => {
    if (!run) return;
    const refresh = () => {
      const seconds = Math.min(
        14400,
        run.seconds + Math.floor((performance.now() - run.at) / 1000),
      );
      onChange(String(seconds));
      if (seconds === 14400) {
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
  }, [run, onChange, onRunning]);
  return (
    <View>
      <Field
        label="Actual duration (seconds)"
        keyboardType="number-pad"
        value={value}
        onChangeText={onChange}
        editable={!disabled && !run}
      />
      <Body>The timer pauses when you leave the app. Pause it before saving your set.</Body>
      <Action
        title={run ? "Pause timer" : "Start / resume timer"}
        variant="secondary"
        disabled={disabled}
        onPress={() => {
          if (run) {
            onChange(
              String(
                Math.min(14400, run.seconds + Math.floor((performance.now() - run.at) / 1000)),
              ),
            );
            setRun(undefined);
            onRunning(false);
          } else {
            const seconds = Number(value);
            if (!Number.isInteger(seconds) || seconds < 0 || seconds >= 14400) return;
            setRun({ at: performance.now(), seconds });
            onRunning(true);
          }
        }}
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
