import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";

import { toCheckInView } from "@/features/check-in/model/check-in.mapper";
import {
  CheckInKind,
  CheckInSchema,
} from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

describe("toCheckInView", () => {
  it("maps a missed-streak check-in", () => {
    const view = toCheckInView(
      create(CheckInSchema, {
        checkInId: "ci-1",
        kind: CheckInKind.MISSED_STREAK,
        missedDates: [{ year: 2026, month: 11, day: 20 }],
        sessionsToEase: 2,
      }),
    );
    expect(view).toEqual({
      id: "ci-1",
      kind: "MISSED_STREAK",
      missedDates: [expect.any(String)],
      sessionsToEase: 2,
    });
  });

  it("returns no check-in for an unknown kind", () => {
    const unspecified = create(CheckInSchema, {
      checkInId: "ci-1",
      kind: CheckInKind.UNSPECIFIED,
    });
    expect(toCheckInView(unspecified)).toBeUndefined();
    expect(toCheckInView(create(CheckInSchema, { checkInId: "ci-2", kind: 99 }))).toBeUndefined();
  });

  it("returns no check-in when absent", () => {
    expect(toCheckInView(undefined)).toBeUndefined();
  });

  it("maps a stuck-slot check-in and parses the slot", () => {
    const view = toCheckInView(
      create(CheckInSchema, {
        checkInId: "ci-2",
        kind: CheckInKind.STUCK_SLOT,
        slot: "wed:17:30-19:00",
        missedDates: [{ year: 2026, month: 11, day: 25 }],
        moveOptions: [1, 4],
        canRemove: true,
      }),
    );
    expect(view).toEqual({
      id: "ci-2",
      kind: "STUCK_SLOT",
      day: "Wednesday",
      time: "17:30–19:00",
      missedDates: ["Wed 25 Nov"],
      moveOptions: [1, 4],
      canRemove: true,
    });
  });

  it("maps a start-only slot", () => {
    const view = toCheckInView(
      create(CheckInSchema, { checkInId: "ci-4", kind: CheckInKind.STUCK_SLOT, slot: "wed:17:30" }),
    );
    expect(view).toMatchObject({ kind: "STUCK_SLOT", day: "Wednesday", time: "17:30" });
  });

  it.each(["", "xyz:17:30-19:00", "wed:17:30-", "wed"])(
    "drops a stuck slot with slot %j",
    (slot) => {
      const bad = create(CheckInSchema, { checkInId: "ci-3", kind: CheckInKind.STUCK_SLOT, slot });
      expect(toCheckInView(bad)).toBeUndefined();
    },
  );
});
