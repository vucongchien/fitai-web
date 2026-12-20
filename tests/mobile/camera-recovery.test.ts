// @vitest-environment node
import fs from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

import { expect, it } from "vitest";

import { CameraCheckpointStore } from "../../apps/mobile/src/workout/camera-checkpoint-store";
import { isCameraDraft, trackedRequest } from "../../apps/mobile/src/workout/camera-result";
import { manualSet } from "../../apps/mobile/src/workout/manual-session";
import { EdgeRefereeSession } from "../../src/shared/motion/edge-referee";
import { parseMotionRule } from "../../src/shared/motion/rule-parser";

function referee(timed = false) {
  const slug = timed ? "plank" : "squat";
  return new EdgeRefereeSession(
    parseMotionRule(
      slug,
      JSON.parse(fs.readFileSync(`public/models/rules/${slug}_rule.json`, "utf8")),
    ),
  );
}
function progress(timed = false) {
  const snapshot = referee(timed).checkpoint();
  return {
    ...snapshot,
    value: timed ? 12 : 2,
    elapsedMs: 15000,
    holdMs: timed ? 12000 : 0,
    frameIndex: 100,
    scoreCount: 80,
    scoreSum: 7600,
    reps: timed
      ? []
      : [1, 2].map((repNumber) => ({
          repNumber,
          romPercentage: 90,
          errorCodes: [] as string[],
          jointAngles: { primary: 80 },
        })),
  };
}

it("restores confirmed movement without counting app downtime or retaining an unfinished rep", () => {
  const engine = referee();
  engine.restoreCheckpoint(progress());
  expect(engine.recoveryFrame().repCount).toBe(2);
  expect(engine.recoveryFrame().repPhase).toBe("REST");
  expect(engine.recoveryFrame().personDetected).toBe(false);
  engine.processKeypoints([], 100);
  engine.processKeypoints([], 1_000_000);
  expect(engine.getConfirmedValue()).toBe(2);
  expect(engine.checkpoint().elapsedMs).toBeLessThan(16000);
  const checkpoint = engine.checkpoint();
  checkpoint.reps[0].jointAngles!.primary = 1;
  expect(engine.checkpoint().reps[0].jointAngles!.primary).toBe(80);
});

it("keeps real reps if neither technique nor range of motion could be measured", () => {
  const engine = referee();
  const snapshot = progress();
  engine.restoreCheckpoint({
    ...snapshot,
    scoreCount: 0,
    scoreSum: 0,
    reps: snapshot.reps.map((rep) => ({ ...rep, romPercentage: null })),
  });
  expect(engine.buildSetTelemetry(0)).toMatchObject({
    countedReps: 2,
    averageRom: null,
    formScore: null,
    reps: [],
  });
  expect(engine.recoveryFrame().formScore).toBeNull();
});
it.each([false, true])("saves verified movement without a technique score (timed=%s)", (timed) => {
  const engine = referee(timed);
  const snapshot = progress(timed);
  engine.restoreCheckpoint({ ...snapshot, scoreCount: 0, scoreSum: 0 });
  const base = manualSet({
    sessionId: "s",
    exerciseId: timed ? "plank" : "squat",
    setNumber: 1,
    targetReps: 20,
    actualReps: 1,
    weight: 0,
    rpe: 0,
  });
  const result = trackedRequest({ referee: engine, frames: 100, valid: 80, base }, timed);
  expect(result.actualReps).toBe(timed ? 12 : 2);
  expect(result.formScore).toBeUndefined();
  expect(isCameraDraft(result)).toBe(true);
  expect(isCameraDraft(base)).toBe(false);
  expect(result.reps).toHaveLength(timed ? 0 : 2);
});

it("keeps seconds separate from reps and rejects changed rules or corrupt saved counters", () => {
  const engine = referee(true);
  engine.restoreCheckpoint(progress(true));
  expect(engine.recoveryFrame().holdDurationSeconds).toBe(12);
  expect(engine.buildSetTelemetry(0.8)).toMatchObject({
    countedReps: 12,
    averageRom: null,
    formScore: 95,
    reps: [],
  });
  expect(() => referee().restoreCheckpoint(progress(true))).toThrow("does not match");
  expect(() => referee().restoreCheckpoint({ ...progress(), value: NaN })).toThrow();
  expect(() => referee().restoreCheckpoint({ ...progress(), reps: [] })).toThrow();
  expect(() => referee().restoreCheckpoint({ ...progress(), scoreCount: 0 })).toThrow();
});

it("reopens real SQLite recovery data, isolates account/session keys and serializes logout", async () => {
  const sqlite = new DatabaseSync(":memory:");
  const database = {
    execAsync: async (sql: string) => {
      sqlite.exec(sql);
    },
    getFirstAsync: async <T>(sql: string, ...params: SQLInputValue[]) =>
      (sqlite.prepare(sql).get(...params) as T | undefined) ?? null,
    getAllAsync: async <T>(sql: string, ...params: SQLInputValue[]) =>
      sqlite.prepare(sql).all(...params) as T[],
    runAsync: async (sql: string, ...params: SQLInputValue[]) => ({
      changes: Number(sqlite.prepare(sql).run(...params).changes),
    }),
  };
  const key = { sessionId: "session", exerciseId: "squat", setNumber: 1 };
  const request = manualSet({ ...key, actualReps: 2, targetReps: 10, weight: 12.5, rpe: 7 });
  const checkpoint = { request, tracker: progress(), frames: 100, valid: 80 };
  const account = new AbortController();
  try {
    const first = new CameraCheckpointStore(async () => database);
    await first.write("athlete", checkpoint, account.signal);
    await first.write("other", checkpoint, account.signal);
    const reopened = new CameraCheckpointStore(async () => database);
    expect(await reopened.latestForSession("athlete", key.sessionId, account.signal)).toEqual(key);
    expect((await reopened.read("athlete", key, account.signal))?.request.weight).toBe(12.5);
    expect(
      await reopened.read("athlete", { ...key, setNumber: 2 }, account.signal),
    ).toBeUndefined();
    await reopened.clearSession("athlete", key.sessionId, account.signal);
    expect(await reopened.read("athlete", key, account.signal)).toBeUndefined();
    const cleanup = reopened.clearUser("other");
    account.abort();
    await expect(reopened.write("other", checkpoint, account.signal)).rejects.toThrow(
      "Session changed",
    );
    await cleanup;
    expect(await reopened.read("other", key, new AbortController().signal)).toBeUndefined();
  } finally {
    sqlite.close();
  }
});
