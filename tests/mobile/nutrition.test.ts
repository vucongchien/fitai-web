// @vitest-environment node
import { Code, ConnectError } from "@connectrpc/connect";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../apps/mobile/src/auth/provider", () => ({ useAuth: () => ({}) }));

import { outcomeUnknown } from "../../apps/mobile/src/api/use-account-write";
import {
  dateRange,
  mealRequest,
  recentDays,
  titleCase,
} from "../../apps/mobile/src/nutrition/model";

describe("mobile nutrition input", () => {
  it("capitalizes both enum names and field labels", () => {
    expect(titleCase("BREAKFAST")).toBe("Breakfast");
    expect(titleCase("protein")).toBe("Protein");
  });
  it("sends explicit macros and leaves the server in charge of the recording time", () => {
    const request = mealRequest(" Rice & chicken ", "LUNCH", {
      calories: "450",
      protein: "32.5",
      carbs: "50",
      fat: "10",
    });
    expect(request).toMatchObject({
      mealName: "Rice & chicken",
      mealType: "LUNCH",
      calories: 450,
      protein: 32.5,
      loggedAt: "",
    });
  });
  it.each(["", "0", "NaN", "Infinity", "10001", "-5"])(
    "rejects invalid calories: %s",
    (calories) => {
      expect(() =>
        mealRequest("Meal", "DINNER", { calories, protein: "0", carbs: "0", fat: "0" }),
      ).toThrow();
    },
  );
  it("rejects negative macros and missing meal names", () => {
    expect(() =>
      mealRequest("Meal", "SNACK", { calories: "300", protein: "-1", carbs: "0", fat: "0" }),
    ).toThrow();
    expect(() =>
      mealRequest(" ", "SNACK", { calories: "300", protein: "1", carbs: "0", fat: "0" }),
    ).toThrow();
  });
  it("uses inclusive UTC dates across month and time-zone boundaries", () => {
    expect(recentDays(7, new Date("2026-12-01T00:15:00+07:00"))).toEqual({
      startDate: "2026-11-24",
      endDate: "2026-11-30",
    });
    expect(dateRange("2024-02-29", "2024-02-29")).toEqual({
      startDate: "2024-02-29",
      endDate: "2024-02-29",
    });
  });
  it.each([
    ["2026-02-29", "2026-03-01"],
    ["2026-12-02", "2026-12-01"],
    ["2026-1-01", "2026-12-01"],
  ])("rejects invalid or reversed dates", (start, end) => {
    expect(() => dateRange(start, end)).toThrow();
  });
  it("treats timeout, transport and internal failures as unknown write outcomes", () => {
    expect(outcomeUnknown(new ConnectError("offline", Code.Unavailable))).toBe(true);
    expect(outcomeUnknown(new ConnectError("deadline", Code.DeadlineExceeded))).toBe(true);
    expect(outcomeUnknown(new ConnectError("internal", Code.Internal))).toBe(true);
    expect(outcomeUnknown(new ConnectError("invalid", Code.InvalidArgument))).toBe(false);
    expect(outcomeUnknown(new ConnectError("expired", Code.Unauthenticated))).toBe(false);
  });
});
