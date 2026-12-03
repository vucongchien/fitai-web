import { useEffect, useState } from "react";
import { AppState } from "react-native";

export function useToday() {
  const [day, setDay] = useState(() => new Date().toISOString().slice(0, 10));
  useEffect(() => {
    function refresh() {
      setDay(new Date().toISOString().slice(0, 10));
    }
    const now = new Date();
    const tomorrow = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
    const timer = setTimeout(refresh, tomorrow - now.getTime() + 50);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [day]);
  return day;
}
