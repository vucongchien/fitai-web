import { describe, expect, it } from "vitest";

import { resolveEntryRoute } from "@/shared/auth/route-decision";

describe("resolveEntryRoute", () => {
  it("sends a signed-out visitor to login", () => {
    expect(resolveEntryRoute({ hasValidSession: false, profile: "finished" })).toBe("/login");
  });

  it("sends an athlete who has not finished onboarding there, even with a complete profile", () => {
    expect(resolveEntryRoute({ hasValidSession: true, profile: "unfinished" })).toBe("/onboarding");
    expect(resolveEntryRoute({ hasValidSession: true, profile: "missing" })).toBe("/onboarding");
  });

  it("lets an athlete who finished (or skipped) onboarding in", () => {
    expect(resolveEntryRoute({ hasValidSession: true, profile: "finished" })).toBe("/home");
  });

  it("does not trap the athlete in onboarding when the profile cannot be read", () => {
    expect(resolveEntryRoute({ hasValidSession: true, profile: "unreadable" })).toBe("/home");
  });
});

describe("onboardingStateOf", () => {
  it("reads the profile and GetProfile errors", async () => {
    const { Code, ConnectError } = await import("@connectrpc/connect");
    const { onboardingStateOf } = await import("@/shared/auth/route-decision");
    expect(onboardingStateOf({ onboardingFinishedAt: "2026-11-29T08:00:00Z" })).toBe("finished");
    expect(onboardingStateOf({ onboardingFinishedAt: "" })).toBe("unfinished");
    expect(onboardingStateOf(null, new ConnectError("no profile", Code.NotFound))).toBe("missing");
    expect(onboardingStateOf(null, new ConnectError("down", Code.Unavailable))).toBe("unreadable");
  });
});
