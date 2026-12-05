import { describe, expect, it } from "vitest";

import {
  claimedShareRewardOn,
  SHARE_COIN_REWARD,
} from "@/features/gamification/model/share-reward";

describe("share-reward", () => {
  it("exports SHARE_COIN_REWARD as 5", () => {
    expect(SHARE_COIN_REWARD).toBe(5);
  });

  it("detects whether EARN_SHARE was already claimed on the same UTC day", () => {
    const now = new Date("2026-06-15T23:50:00.000Z");
    expect(
      claimedShareRewardOn(
        [
          { reason: "EARN_CHECKIN", activityDate: "2026-06-15" },
          { reason: "EARN_SHARE", activityDate: "2026-06-14" },
        ],
        now,
      ),
    ).toBe(false);

    expect(claimedShareRewardOn([{ reason: "EARN_SHARE", activityDate: "2026-06-15" }], now)).toBe(
      true,
    );
  });
});
