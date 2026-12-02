import { useEffect, useState } from "react";
import { AppState, Text, Vibration, View } from "react-native";

import { Action, Body, styles } from "../ui/primitives";

export function remainingRest(deadline: number, now = Date.now()) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

const REST_EXTENSION_SECONDS = 10;

export function RestTimer({
  deadline,
  onChange,
  disabled,
}: {
  deadline: number;
  onChange(deadline: number | undefined): void;
  disabled?: boolean;
}) {
  const [seconds, setSeconds] = useState(() => remainingRest(deadline));
  useEffect(() => {
    let notified = remainingRest(deadline) === 0;
    let canceled = false;
    const refresh = () => {
      const remaining = remainingRest(deadline);
      setSeconds(remaining);
      if (remaining === 0 && !notified && AppState.currentState === "active") {
        notified = true;
        Vibration.vibrate(250);
        void import("expo-speech")
          .then(({ speak }) => {
            if (!canceled && AppState.currentState === "active") speak("Rest finished.");
          })
          .catch(() => undefined);
      }
    };
    refresh();
    const timer = setInterval(() => {
      refresh();
      if (remainingRest(deadline) === 0) clearInterval(timer);
    }, 1000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      canceled = true;
      clearInterval(timer);
      subscription.remove();
    };
  }, [deadline]);
  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.rowTitle}>
        Take a breather.
      </Text>
      {seconds > 0 ? (
        <Body>
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} rest remaining
        </Body>
      ) : (
        <Text style={styles.body} accessibilityLiveRegion="polite">
          Rest finished. Continue when you feel ready.
        </Text>
      )}
      <Action
        title={`Add ${REST_EXTENSION_SECONDS} seconds`}
        variant="secondary"
        disabled={disabled}
        onPress={() => onChange(Math.max(Date.now(), deadline) + REST_EXTENSION_SECONDS * 1000)}
      />
      <Action
        title={seconds > 0 ? "Skip rest" : "Continue training"}
        variant="secondary"
        disabled={disabled}
        onPress={() => onChange(undefined)}
      />
    </View>
  );
}
