import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";

import { scheduledToday } from "../../apps/mobile/src/home/model";
import { RoadmapSchema } from "../../src/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

const roadmap = create(RoadmapSchema, {
  weekPlans: [
    {
      dayPlans: [
        {
          scheduledDate: { year: 2026, month: 12, day: 3 },
          sessionPlans: [
            { sessionPlanId: "late", slotTime: "18:00" },
            { sessionPlanId: "early", slotTime: "08:00" },
            {
              sessionPlanId: "override",
              slotTime: "06:00",
              scheduledDate: { year: 2026, month: 12, day: 2 },
            },
          ],
        },
        {
          scheduledDate: { year: 2026, month: 12, day: 2 },
          sessionPlans: [{ sessionPlanId: "yesterday", slotTime: "09:00" }],
        },
        { sessionPlans: [{ sessionPlanId: "undated", slotTime: "10:00" }] },
      ],
    },
  ],
});

describe("mobile today's schedule", () => {
  it("uses the athlete's time zone across midnight and sorts without mutating the roadmap", () => {
    const now = new Date("2026-12-02T18:00:00Z");
    expect(
      scheduledToday(roadmap, "Asia/Ho_Chi_Minh", now).map((session) => session.sessionPlanId),
    ).toEqual(["early", "late"]);
    expect(roadmap.weekPlans[0].dayPlans[0].sessionPlans[0].sessionPlanId).toBe("late");
  });
  it("prefers a session's explicit date and excludes undated sessions", () => {
    expect(
      scheduledToday(roadmap, "UTC", new Date("2026-12-02T18:00:00Z")).map(
        (session) => session.sessionPlanId,
      ),
    ).toEqual(["override", "yesterday"]);
  });
  it("falls back to UTC for an invalid saved zone and handles no roadmap", () => {
    const now = new Date("2026-12-03T10:00:00Z");
    expect(scheduledToday(roadmap, "bad-zone", now)).toHaveLength(2);
    expect(scheduledToday(undefined, "UTC", now)).toEqual([]);
  });
});
