import { describe, expect, it } from "vitest";

import {
  activeSessionConflictHref,
  parseAfterCancelHref,
} from "@/features/workout/model/active-session-conflict";

describe("activeSessionConflictHref", () => {
  it("points back to roadmap with the requested live session as next", () => {
    const href = activeSessionConflictHref("plan-b");
    const url = new URL(href, "http://localhost");

    expect(url.pathname).toBe("/roadmap");
    expect(url.searchParams.get("conflict")).toBe("active_session");
    expect(url.searchParams.get("next")).toBe("/workouts/live/plan-b");
  });
});

describe("parseAfterCancelHref", () => {
  it("accepts a live session path", () => {
    expect(parseAfterCancelHref("/workouts/live/0b6c9a3e-1f2d-4c1a-9e8b-123456789abc")).toBe(
      "/workouts/live/0b6c9a3e-1f2d-4c1a-9e8b-123456789abc",
    );
  });

  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["absolute url", "https://evil.example/workouts/live/x"],
    ["protocol-relative url", "//evil.example/workouts/live/x"],
    ["other app path", "/admin"],
    ["path traversal", "/workouts/live/../admin"],
    ["nested segment", "/workouts/live/plan/summary"],
  ])("falls back to /roadmap for %s", (_label, next) => {
    expect(parseAfterCancelHref(next)).toBe("/roadmap");
  });
});
