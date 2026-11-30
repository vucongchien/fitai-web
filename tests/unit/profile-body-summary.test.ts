import { describe, expect, it } from "vitest";

import { bodySummary } from "@/features/profile/components/profile-settings-view";

describe("bodySummary", () => {
  it("shows unset measurements as not set and hides the BMI", () => {
    expect(bodySummary(0, 0, 0)).toBe("Weight not set • Height not set");
    expect(bodySummary(72, 0, 0)).toBe("72 kg • Height not set");
    expect(bodySummary(72, 180, 22.2)).toBe("72 kg • 180 cm • BMI 22.2");
  });
});
