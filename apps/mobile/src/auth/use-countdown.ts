import { useEffect, useState } from "react";
import { AppState } from "react-native";

export function useCountdown(deadline: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = setInterval(update, 1000);
    const foreground = AppState.addEventListener("change", (state) => {
      if (state === "active") update();
    });
    return () => {
      clearInterval(timer);
      foreground.remove();
    };
  }, []);
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
