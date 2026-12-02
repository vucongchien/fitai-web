// @vitest-environment node
import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";

import { LatestStream } from "../../apps/mobile/src/api/latest-stream";
import { inviteCode, ownedMatch, pendingInviteCode } from "../../apps/mobile/src/arena/model";
import { FrameGate } from "../../apps/mobile/src/camera/frame-gate";
import { SoloMatchViewSchema } from "../../src/shared/api/gen/contracts/core/solo_match/v1/message/match_message_pb";

it("keeps only the newest frame and gives terminal control priority", async () => {
  const input = new LatestStream({ kind: "config" });
  const iterator = input[Symbol.asyncIterator]();
  expect((await iterator.next()).value).toEqual({ kind: "config" });
  input.offer({ kind: "stale" });
  input.offer({ kind: "new" });
  expect((await iterator.next()).value).toEqual({ kind: "new" });
  input.offer({ kind: "discarded" });
  input.endWith({ kind: "submit" });
  expect((await iterator.next()).value).toEqual({ kind: "submit" });
  expect((await iterator.next()).done).toBe(true);
  const waiting = new LatestStream({ kind: "config" });
  const next = waiting[Symbol.asyncIterator]();
  await next.next();
  const pending = next.next();
  waiting.close();
  expect((await pending).done).toBe(true);
});
it("requires stable visible COCO joints and recalibrates after a gap", () => {
  const gate = new FrameGate();
  const frame = (timestampMs: number) => ({
    timestampMs,
    latencyMs: 10,
    width: 640,
    height: 480,
    keypoints: Array.from({ length: 17 }, () => ({ x: 0.5, y: 0.5, score: 0.9 })),
  });
  expect(gate.accept(frame(0))).toBe(false);
  for (const time of [300, 600, 900, 1200]) expect(gate.accept(frame(time))).toBe(false);
  expect(gate.accept(frame(1500))).toBe(true);
  expect(gate.accept(frame(1500))).toBe(false);
  expect(gate.accept(frame(2500))).toBe(false);
  const invalid = frame(2700);
  invalid.keypoints[5]!.x = NaN;
  expect(gate.accept(invalid)).toBe(false);
});
describe("Arena ownership and invite routes", () => {
  it("validates codes and keeps external/privileged links inert", () => {
    expect(inviteCode(" k7q2m9xa ")).toBe("K7Q2M9XA");
    expect(() => inviteCode("../../admin")).toThrow();
    expect(pendingInviteCode("fitai://invite/K7Q2M9XA", undefined)).toBe("K7Q2M9XA");
    expect(
      pendingInviteCode("https://fitai.example/challenge/invite/K7Q2M9XA", "https://fitai.example"),
    ).toBe("K7Q2M9XA");
    expect(
      pendingInviteCode("https://evil.invalid/challenge/invite/K7Q2M9XA", "https://fitai.example"),
    ).toBeUndefined();
    expect(pendingInviteCode("fitai://invite/K7Q2M9XA?redirect=/admin", undefined)).toBeUndefined();
  });
  it("rejects a match belonging to another account", () => {
    const match = create(SoloMatchViewSchema, {
      matchId: "match",
      participants: [{ user: { userId: "athlete" } }],
    });
    expect(ownedMatch(match, "athlete")).toBe(match);
    expect(() => ownedMatch(match, "other")).toThrow();
  });
});
