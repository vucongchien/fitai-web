import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";

import { getOverviewUsage } from "@/features/admin/model/overview";
import { CoachingModelUsageRowSchema } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

describe("admin overview usage", () => {
  it("groups Coaching tokens by Vietnam day and feature without turning missing usage into zero", () => {
    const rows = [
      {
        day: "2026-12-04",
        feature: "INITIATE_4_WEEK",
        model: "alpha",
        calls: 2n,
        callsWithUsage: 1n,
        inputTokens: 18n,
        outputTokens: 2n,
      },
      {
        day: "2026-12-04",
        feature: "INITIATE_4_WEEK",
        model: "beta",
        calls: 1n,
        callsWithUsage: 1n,
        inputTokens: 20n,
      },
      {
        day: "2026-12-04",
        feature: "ADAPTIVE_CYCLE",
        model: "alpha",
        calls: 1n,
        callsWithUsage: 1n,
        inputTokens: 4n,
      },
      {
        day: "2026-12-05",
        feature: "REGENERATE_PENDING",
        model: "alpha",
        calls: 1n,
        callsWithUsage: 0n,
      },
    ].map((row) => create(CoachingModelUsageRowSchema, row));
    const now = new Date("2026-12-04T17:00:00Z");
    const got = getOverviewUsage(rows, now);

    expect(got).toMatchObject({ calls: 5n, measured: 3n, tokens: 44n });
    expect(got.totalPoints).toHaveLength(7);
    expect(got.totalPoints.slice(-3)).toStrictEqual([
      { label: "03/12", value: 0 },
      { label: "04/12", value: 44 },
      { label: "05/12", value: null },
    ]);
    expect(got.features.map(({ feature, tokens }) => ({ feature, tokens }))).toStrictEqual([
      { feature: "INITIATE_4_WEEK", tokens: 40n },
      { feature: "ADAPTIVE_CYCLE", tokens: 4n },
      { feature: "REGENERATE_PENDING", tokens: null },
    ]);
    expect(got.features[0].points).toHaveLength(7);
    expect(got.features.map(({ points }) => points.slice(-3))).toStrictEqual([
      [
        { label: "03/12", value: 0 },
        { label: "04/12", value: 40 },
        { label: "05/12", value: 0 },
      ],
      [
        { label: "03/12", value: 0 },
        { label: "04/12", value: 4 },
        { label: "05/12", value: 0 },
      ],
      [
        { label: "03/12", value: 0 },
        { label: "04/12", value: 0 },
        { label: "05/12", value: null },
      ],
    ]);
  });

  it("keeps the three features with the most measured tokens without trimming the card total", () => {
    const rows = [
      "ADAPTIVE_CYCLE",
      "REGENERATE_PENDING",
      "INITIATE_4_WEEK",
      "SUGGEST_AD_HOC_SESSION",
    ].map((feature, index) =>
      create(CoachingModelUsageRowSchema, {
        day: "2026-12-05",
        feature,
        calls: 1n,
        callsWithUsage: 1n,
        inputTokens: BigInt(index + 1),
      }),
    );
    const got = getOverviewUsage(rows, new Date("2026-12-05T00:00:00Z"));

    expect(got.tokens).toBe(10n);
    expect(got.totalPoints.at(-1)).toStrictEqual({ label: "05/12", value: 10 });
    expect(got.features.map(({ feature }) => feature)).toStrictEqual([
      "SUGGEST_AD_HOC_SESSION",
      "INITIATE_4_WEEK",
      "REGENERATE_PENDING",
    ]);
  });

  it("fills the chart with known Coaching features when fewer than three had calls", () => {
    const rows = [
      create(CoachingModelUsageRowSchema, {
        day: "2026-12-05",
        feature: "ADAPTIVE_CYCLE",
        calls: 1n,
        callsWithUsage: 1n,
      }),
    ];
    const got = getOverviewUsage(rows, new Date("2026-12-05T00:00:00Z"));

    expect(got.features.map(({ feature, tokens }) => ({ feature, tokens }))).toStrictEqual([
      { feature: "ADAPTIVE_CYCLE", tokens: 0n },
      { feature: "INITIATE_4_WEEK", tokens: 0n },
      { feature: "SUGGEST_AD_HOC_SESSION", tokens: 0n },
    ]);
  });
});
