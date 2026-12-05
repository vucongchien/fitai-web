import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
