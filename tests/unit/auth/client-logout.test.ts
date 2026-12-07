import { beforeEach, describe, expect, it } from "vitest";

import { clearClientSessionStorage } from "@/shared/auth/client-logout";

describe("clearClientSessionStorage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("clears sessionStorage and FitAI-prefixed localStorage keys while preserving unrelated keys", () => {
    window.sessionStorage.setItem("workout_draft", "1");
    window.localStorage.setItem("fitai_ai_plan_adjustment", '{"delta":1}');
    window.localStorage.setItem("fitai-onboarding", '{"step":2}');
    window.localStorage.setItem("fitai:workout-report:1", '{"score":90}');
    window.localStorage.setItem("unrelated_theme", "dark");

    clearClientSessionStorage();

    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage.getItem("fitai_ai_plan_adjustment")).toBeNull();
    expect(window.localStorage.getItem("fitai-onboarding")).toBeNull();
    expect(window.localStorage.getItem("fitai:workout-report:1")).toBeNull();
    expect(window.localStorage.getItem("unrelated_theme")).toBe("dark");
  });
});
