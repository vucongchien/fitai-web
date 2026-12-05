export function subscribeVisibleRefresh(refresh: () => void, intervalMs: number) {
  const onRefresh = () => {
    if (document.visibilityState !== "hidden") refresh();
  };
  onRefresh();
  const timer = window.setInterval(onRefresh, intervalMs);
  window.addEventListener("focus", onRefresh);
  window.addEventListener("online", onRefresh);
  document.addEventListener("visibilitychange", onRefresh);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", onRefresh);
    window.removeEventListener("online", onRefresh);
    document.removeEventListener("visibilitychange", onRefresh);
  };
}
