import { useEffect, useState } from "react";
import { AppState, Text, View } from "react-native";

import { Action, Body, styles } from "../ui/primitives";

export function remainingRest(deadline: number, now = Date.now()) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export function RestTimer({ deadline, onDismiss }: { deadline: number; onDismiss(): void }) {
  const [seconds, setSeconds] = useState(() => remainingRest(deadline));
  useEffect(() => {
    const refresh = () => setSeconds(remainingRest(deadline));
    refresh();
    const timer = setInterval(() => {
      refresh();
      if (remainingRest(deadline) === 0) clearInterval(timer);
    }, 1000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [deadline]);
  return (
    <View style={styles.row}>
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
        title={seconds > 0 ? "Skip rest" : "Continue training"}
        variant="secondary"
        onPress={onDismiss}
      />
    </View>
  );
}
