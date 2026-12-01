// @vitest-environment node
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";

import {
  initialAnswers,
  initialMeasurements,
  profileConfirms,
  stepRequest,
  validateBirthDate,
  validateSlots,
} from "../../apps/mobile/src/onboarding/model";
import {
  BodySide,
  Equipment,
  InjurySeverity,
  JointRegion,
} from "../../src/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";
import {
  GetProfileResponseSchema,
  SaveHealthProfileRequestSchema,
} from "../../src/shared/api/gen/contracts/supporting/profile/v1/message/profile_messages_pb";

describe("mobile onboarding", () => {
  it("keeps unknown answers blank and seeds server values without replaying old injuries", () => {
    expect(initialAnswers(null).goals).toEqual([]);
    expect(initialAnswers(null).gender).toBe("");
    const saved = create(GetProfileResponseSchema, {
      weightKg: 72,
      goals: ["STRENGTH"],
      injuries: [{ injuryId: "existing", region: JointRegion.KNEE }],
    });
    expect(initialMeasurements(saved).weightKg).toBe("72");
    expect(initialAnswers(saved).goals).toEqual(["STRENGTH"]);
    expect(initialAnswers(saved).injuries).toEqual([]);
  });

  it("sends only the current step and accepts decimal-comma input", () => {
    const answers = initialAnswers(null);
    answers.gender = "FEMALE";
    answers.experienceLevel = "BEGINNER";
    answers.goals = ["STRENGTH"];
    const request = stepRequest(
      "training",
      answers,
      { ...initialMeasurements(null), weightKg: "68,5" },
      "Asia/Ho_Chi_Minh",
    );
    expect(request.weightKg).toBe(68.5);
    expect(request.experienceLevel).toBe("BEGINNER");
    expect(request.gender).toBe("");
    expect(request.goals).toEqual([]);
    expect(request.finishOnboarding).toBe(false);
  });

  it.each(["NaN", "Infinity", "1e2", "-40", "0", "301", "60kg"])(
    "rejects invalid weight %s",
    (weightKg) => {
      expect(() =>
        stepRequest(
          "training",
          initialAnswers(null),
          { ...initialMeasurements(null), weightKg },
          "UTC",
        ),
      ).toThrow();
    },
  );

  it("allows skipping a field without sending a replacement zero as user data", () => {
    const request = stepRequest("body", initialAnswers(null), initialMeasurements(null), "UTC");
    expect(request.heightCm).toBe(0);
    expect(request.dateOfBirth).toBe("");
  });

  it("validates real calendar dates and birthday boundaries", () => {
    const today = new Date(2026, 11, 1);
    expect(() => validateBirthDate("2000-02-29", today)).not.toThrow();
    expect(() => validateBirthDate("2001-02-29", today)).toThrow("calendar");
    expect(() => validateBirthDate("2012-12-01", today)).not.toThrow();
    expect(() => validateBirthDate("2012-12-02", today)).toThrow("14 and 90");
    expect(() => validateBirthDate("2027-01-01", today)).toThrow("14 and 90");
  });

  it("rejects invalid, duplicate, overnight and overlapping weekly slots", () => {
    for (const slots of [
      ["mon:24:00-25:00"],
      ["mon:19:00-17:00"],
      ["mon:17:00-18:00", "mon:17:00-18:00"],
      ["mon:17:00-19:00", "mon:18:00-20:00"],
    ]) {
      expect(() => validateSlots(slots)).toThrow();
    }
    expect(() =>
      validateSlots(["mon:17:00-18:00", "mon:18:00-19:00", "tue:17:00-19:00"]),
    ).not.toThrow();
    expect(() =>
      validateSlots(
        Array.from(
          { length: 11 },
          (_, index) =>
            `mon:${String(index).padStart(2, "0")}:00-${String(index + 1).padStart(2, "0")}:00`,
        ),
      ),
    ).toThrow("10");
  });

  it("confirms only matching submitted fields and a server finish marker", () => {
    const saved = create(GetProfileResponseSchema, {
      goals: ["STRENGTH"],
      weightKg: 68.5,
      availableEquipment: [Equipment.BODY_ONLY],
      onboardingFinishedAt: "2026-12-01T00:00:00Z",
    });
    const request = create(SaveHealthProfileRequestSchema, {
      weightKg: 68.5,
      finishOnboarding: true,
    });
    expect(profileConfirms(saved, request)).toBe(true);
    expect(profileConfirms({ ...saved, weightKg: 69 }, request)).toBe(false);
    expect(profileConfirms({ ...saved, onboardingFinishedAt: "" }, request)).toBe(false);
  });

  it("requires the saved injury details, not only a matching body area", () => {
    const request = create(SaveHealthProfileRequestSchema, {
      injuries: [
        {
          region: JointRegion.KNEE,
          side: BodySide.LEFT,
          severity: InjurySeverity.MILD,
          notes: "Reported",
        },
      ],
    });
    const saved = create(GetProfileResponseSchema, {
      injuries: [{ ...request.injuries[0], injuryId: "injury", severity: InjurySeverity.SEVERE }],
    });
    expect(profileConfirms(saved, request)).toBe(false);
    saved.injuries[0].severity = InjurySeverity.MILD;
    expect(profileConfirms(saved, request)).toBe(true);
    saved.injuries[0].isRecovered = true;
    expect(profileConfirms(saved, request)).toBe(false);
  });
});
