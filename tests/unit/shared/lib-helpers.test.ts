import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { subscribeVisibleRefresh } from "@/features/gamification/model/subscribe-visible-refresh";
import { browserTimeZone } from "@/shared/lib/browser-timezone";
import { useDebounce } from "@/shared/lib/use-debounce";

describe("browserTimeZone", () => {
  it("returns a string IANA timezone or empty string on error", () => {
    const tz = browserTimeZone();
    expect(typeof tz).toBe("string");

    const spy = vi.spyOn(Intl, "DateTimeFormat").mockImplementation(() => {
      throw new Error("unsupported");
    });
    expect(browserTimeZone()).toBe("");
    spy.mockRestore();
  });
});

describe("useDebounce", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("debounces value updates and cleans up on unmount", () => {
    const { result, rerender, unmount } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      { initialProps: { value: "a", delay: 200 } },
    );

    expect(result.current).toBe("a");

    rerender({ value: "ab", delay: 200 });
    expect(result.current).toBe("a");

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current).toBe("a");

    rerender({ value: "abc", delay: 200 });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current).toBe("abc");

    rerender({ value: "abcd", delay: 300 });
    unmount();
    act(() => {
      vi.advanceTimersByTime(300);
    });
  });
});

describe("subscribeVisibleRefresh", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("refreshes immediately when visible, on interval/events, and skips when hidden", () => {
    const refresh = vi.fn();
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });

    const unsubscribe = subscribeVisibleRefresh(refresh, 1000);
    expect(refresh).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(refresh).toHaveBeenCalledTimes(2);

    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("online"));
    expect(refresh).toHaveBeenCalledTimes(4);

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(refresh).toHaveBeenCalledTimes(4);

    unsubscribe();
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    window.dispatchEvent(new Event("focus"));
    expect(refresh).toHaveBeenCalledTimes(4);
  });
});
