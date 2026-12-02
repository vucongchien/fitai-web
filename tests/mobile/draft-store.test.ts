import { mkdtempSync, rmSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

// @vitest-environment node
import { toBinary } from "@bufbuild/protobuf";
import { Code } from "@connectrpc/connect";
import { afterEach, describe, expect, it } from "vitest";

import { SqliteDraftStore, type DraftDatabase } from "../../apps/mobile/src/workout/draft-store";
import { manualSet, type SetDraft } from "../../apps/mobile/src/workout/manual-session";
import { LogWorkoutSetRequestSchema } from "../../src/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

const databases: DatabaseSync[] = [];
const directories: string[] = [];
afterEach(() => {
  for (const database of databases.splice(0)) database.close();
  for (const directory of directories.splice(0)) {
    for (const name of ["drafts.db", "drafts.db-wal", "drafts.db-shm"])
      rmSync(path.join(directory, name), { force: true });
    rmdirSync(directory);
  }
});

function connection(file = ":memory:") {
  const sqlite = new DatabaseSync(file);
  databases.push(sqlite);
  const database: DraftDatabase = {
    execAsync: async (source) => {
      sqlite.exec(source);
    },
    getFirstAsync: async <T>(source: string, ...params: SQLInputValue[]) =>
      (sqlite.prepare(source).get(...params) as T | undefined) ?? null,
    getAllAsync: async <T>(source: string, ...params: SQLInputValue[]) =>
      sqlite.prepare(source).all(...params) as T[],
    runAsync: async (source, ...params) => ({
      changes: Number(sqlite.prepare(source).run(...params).changes),
    }),
  };
  return { sqlite, database };
}

function draft(sessionId = "session-1"): SetDraft {
  return {
    request: manualSet({
      sessionId,
      exerciseId: "squat",
      setNumber: 1,
      actualReps: 8,
      targetReps: 10,
      weight: 0,
      rpe: 7,
    }),
    expectedVersion: 0n,
    state: "uncertain",
  };
}

describe("durable mobile SQLite drafts", () => {
  it("protects a pending intent across store instances and ignores a stale cleanup", async () => {
    const { database } = connection();
    const first = new SqliteDraftStore(async () => database);
    const second = new SqliteDraftStore(async () => database);
    const { signal } = new AbortController();
    const original = draft();
    const replacement = { ...draft(), request: manualSet({ ...draft().request, actualReps: 9 }) };
    await first.write("athlete-a", original, signal);
    await expect(second.write("athlete-a", replacement, signal)).rejects.toThrow(
      "awaiting confirmation",
    );
    expect(await second.read("athlete-a", "session-1", signal)).toEqual(original);
    await first.remove("athlete-a", original, signal);
    await second.write("athlete-a", replacement, signal);
    await first.remove("athlete-a", original, signal);
    expect(await second.read("athlete-a", "session-1", signal)).toEqual(replacement);
  });

  it("unlocks only the exact intent definitively rejected by the server", async () => {
    const { database } = connection();
    const store = new SqliteDraftStore(async () => database);
    const { signal } = new AbortController();
    const original = draft();
    await store.write("athlete-a", original, signal);
    await store.markRejected("athlete-a", original, signal);
    expect((await store.read("athlete-a", "session-1", signal))?.state).toBe("draft");
    const replacement = { ...draft(), request: manualSet({ ...draft().request, actualReps: 9 }) };
    await store.write("athlete-a", replacement, signal);
    await expect(store.markRejected("athlete-a", original, signal)).rejects.toThrow(
      "draft changed",
    );
    expect(await store.read("athlete-a", "session-1", signal)).toEqual(replacement);
  });

  it("reopens persisted Protobuf payloads and lossless version numbers", async () => {
    const directory = mkdtempSync(path.join(tmpdir(), "fitai-drafts-"));
    directories.push(directory);
    const file = path.join(directory, "drafts.db");
    const first = connection(file);
    const store = new SqliteDraftStore(async () => first.database);
    const controller = new AbortController();
    const saved = { ...draft(), expectedVersion: 9007199254740993n };
    await store.write("athlete-a", saved, controller.signal);
    const reopened = new SqliteDraftStore(async () => connection(file).database);
    expect(await reopened.read("athlete-a", "session-1", controller.signal)).toEqual(saved);
  });

  it("isolates account and session and clears only the signed-out account", async () => {
    const { database } = connection();
    const store = new SqliteDraftStore(async () => database);
    const { signal } = new AbortController();
    await store.write("athlete-a", draft(), signal);
    expect(await store.read("athlete-b", "session-1", signal)).toBeUndefined();
    await store.write("athlete-b", draft(), signal);
    await store.write("athlete-a", draft("session-2"), signal);
    await store.remove("athlete-a", draft(), signal);
    expect(await store.read("athlete-a", "session-2", signal)).toBeDefined();
    await store.clearUser("athlete-a");
    expect(await store.read("athlete-a", "session-2", signal)).toBeUndefined();
    expect(await store.read("athlete-b", "session-1", signal)).toBeDefined();
  });

  it("reopens the latest rest deadline, scopes it by account and session, and clears it", async () => {
    const directory = mkdtempSync(path.join(tmpdir(), "fitai-drafts-"));
    directories.push(directory);
    const file = path.join(directory, "drafts.db");
    const store = new SqliteDraftStore(async () => connection(file).database);
    const { signal } = new AbortController();
    await store.writeRest("athlete-a", "session-1", 120_000, signal);
    await store.writeRest("athlete-a", "session-1", 130_000, signal);
    await store.writeRest("athlete-b", "session-1", 200_000, signal);
    const reopened = new SqliteDraftStore(async () => connection(file).database);
    expect(await reopened.readRest("athlete-a", "session-1", signal)).toBe(130_000);
    expect(await reopened.readRest("athlete-a", "session-2", signal)).toBeUndefined();
    await reopened.writeRest("athlete-a", "session-1", undefined, signal);
    expect(await reopened.readRest("athlete-a", "session-1", signal)).toBeUndefined();
    await reopened.writeRest("athlete-a", "session-2", 230_000, signal);
    await reopened.clearUser("athlete-a");
    expect(await reopened.readRest("athlete-a", "session-2", signal)).toBeUndefined();
    expect(await reopened.readRest("athlete-b", "session-1", signal)).toBe(200_000);
  });

  it("migrates old drafts without inventing an observed server version", async () => {
    const { sqlite, database } = connection();
    sqlite.exec(
      "CREATE TABLE set_drafts (user_id TEXT, session_id TEXT, payload BLOB, state TEXT, PRIMARY KEY(user_id, session_id))",
    );
    sqlite
      .prepare("INSERT INTO set_drafts VALUES (?, ?, ?, ?)")
      .run(
        "athlete-a",
        "session-1",
        toBinary(LogWorkoutSetRequestSchema, draft().request),
        "uncertain",
      );
    const store = new SqliteDraftStore(async () => database);
    const stored = await store.read("athlete-a", "session-1", new AbortController().signal);
    expect(stored?.request.actualReps).toBe(8);
    expect(stored?.state).toBe("uncertain");
    expect(stored?.expectedVersion).toBeUndefined();
  });

  it("serializes logout cleanup after a write already in progress", async () => {
    const { database } = connection();
    const original = database.runAsync;
    const entered = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    database.runAsync = async (source, ...params) => {
      const result = await original(source, ...params);
      if (source.startsWith("INSERT")) {
        entered.resolve();
        await release.promise;
      }
      return result;
    };
    const store = new SqliteDraftStore(async () => database);
    const account = new AbortController();
    const writing = store.write("athlete-a", draft(), account.signal);
    const settled = Promise.allSettled([writing]);
    await entered.promise;
    account.abort();
    const cleanup = store.clearUser("athlete-a");
    release.resolve();
    expect(await settled).toMatchObject([{ status: "rejected", reason: { code: Code.Canceled } }]);
    await cleanup;
    expect(
      await store.read("athlete-a", "session-1", new AbortController().signal),
    ).toBeUndefined();
  });
});
