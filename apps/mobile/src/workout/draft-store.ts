import { fromBinary, toBinary } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { LogWorkoutSetRequestSchema } from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

import type { DraftStore, SetDraft } from "./manual-session";

function assertActive(signal: AbortSignal) {
  if (signal.aborted) throw new ConnectError("Session changed", Code.Canceled);
}

type DraftValue = string | number | Uint8Array | null;
export interface DraftDatabase {
  execAsync(source: string): Promise<void>;
  getFirstAsync<T>(source: string, ...params: DraftValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, ...params: DraftValue[]): Promise<T[]>;
  runAsync(source: string, ...params: DraftValue[]): Promise<{ changes: number }>;
}

export class SqliteDraftStore implements DraftStore {
  private database?: Promise<DraftDatabase>;
  private work: Promise<unknown> = Promise.resolve();

  constructor(private readonly connect: () => Promise<DraftDatabase>) {}

  private open() {
    if (!this.database) {
      const opening = (async () => {
        const database = await this.connect();
        await database.execAsync(`
          PRAGMA journal_mode = WAL;
          CREATE TABLE IF NOT EXISTS set_drafts (
            user_id TEXT NOT NULL,
            session_id TEXT NOT NULL,
            payload BLOB NOT NULL,
            state TEXT NOT NULL CHECK(state IN ('draft', 'uncertain')),
            expected_version TEXT,
            PRIMARY KEY (user_id, session_id)
          );
          CREATE TABLE IF NOT EXISTS workout_rest (
            user_id TEXT NOT NULL,
            session_id TEXT NOT NULL,
            deadline INTEGER NOT NULL,
            PRIMARY KEY (user_id, session_id)
          );
        `);
        const columns = await database.getAllAsync<{ name: string }>(
          "PRAGMA table_info(set_drafts)",
        );
        if (!columns.some((column) => column.name === "expected_version"))
          await database.execAsync("ALTER TABLE set_drafts ADD COLUMN expected_version TEXT");
        return database;
      })();
      this.database = opening;
      void opening.catch(() => {
        if (this.database === opening) this.database = undefined;
      });
    }
    return this.database;
  }

  private serial<T>(operation: (database: DraftDatabase) => Promise<T>) {
    const result = this.work.catch(() => undefined).then(async () => operation(await this.open()));
    this.work = result;
    return result;
  }

  read(userId: string, sessionId: string, signal: AbortSignal) {
    return this.serial(async (db): Promise<SetDraft | undefined> => {
      assertActive(signal);
      const row = await db.getFirstAsync<{
        payload: Uint8Array;
        state: SetDraft["state"];
        expected_version: string | null;
      }>(
        "SELECT payload, state, expected_version FROM set_drafts WHERE user_id = ? AND session_id = ?",
        userId,
        sessionId,
      );
      assertActive(signal);
      if (!row) return undefined;
      const request = fromBinary(LogWorkoutSetRequestSchema, row.payload);
      if (request.sessionId !== sessionId) throw new Error("Stored draft does not match session.");
      const expectedVersion =
        row.expected_version === null ? undefined : BigInt(row.expected_version);
      if (expectedVersion !== undefined && expectedVersion < 0n)
        throw new Error("Stored draft version is invalid.");
      return { request, state: row.state, expectedVersion };
    });
  }

  write(userId: string, draft: SetDraft, signal: AbortSignal) {
    return this.serial(async (db) => {
      assertActive(signal);
      const result = await db.runAsync(
        "INSERT INTO set_drafts (user_id, session_id, payload, state, expected_version) VALUES (?, ?, ?, ?, ?) ON CONFLICT (user_id, session_id) DO UPDATE SET payload = excluded.payload, state = excluded.state, expected_version = excluded.expected_version WHERE set_drafts.state = 'draft'",
        userId,
        draft.request.sessionId,
        toBinary(LogWorkoutSetRequestSchema, draft.request),
        draft.state,
        draft.expectedVersion?.toString() ?? null,
      );
      assertActive(signal);
      if (result.changes === 0)
        throw new Error(
          "Another set is awaiting confirmation. Reload the workout before continuing.",
        );
    });
  }

  remove(userId: string, draft: SetDraft, signal: AbortSignal) {
    return this.serial(async (db) => {
      assertActive(signal);
      await db.runAsync(
        "DELETE FROM set_drafts WHERE user_id = ? AND session_id = ? AND payload = ? AND expected_version IS ?",
        userId,
        draft.request.sessionId,
        toBinary(LogWorkoutSetRequestSchema, draft.request),
        draft.expectedVersion?.toString() ?? null,
      );
      assertActive(signal);
    });
  }

  markRejected(userId: string, draft: SetDraft, signal: AbortSignal) {
    return this.serial(async (db) => {
      assertActive(signal);
      const result = await db.runAsync(
        "UPDATE set_drafts SET state = 'draft' WHERE user_id = ? AND session_id = ? AND payload = ? AND expected_version IS ? AND state = 'uncertain'",
        userId,
        draft.request.sessionId,
        toBinary(LogWorkoutSetRequestSchema, draft.request),
        draft.expectedVersion?.toString() ?? null,
      );
      assertActive(signal);
      if (result.changes === 0) throw new Error("Your saved draft changed. Reload the workout.");
    });
  }

  readRest(userId: string, sessionId: string, signal: AbortSignal) {
    return this.serial(async (db) => {
      assertActive(signal);
      const row = await db.getFirstAsync<{ deadline: number }>(
        "SELECT deadline FROM workout_rest WHERE user_id = ? AND session_id = ?",
        userId,
        sessionId,
      );
      assertActive(signal);
      return row?.deadline;
    });
  }

  writeRest(userId: string, sessionId: string, deadline: number | undefined, signal: AbortSignal) {
    return this.serial(async (db) => {
      assertActive(signal);
      if (deadline === undefined) {
        await db.runAsync(
          "DELETE FROM workout_rest WHERE user_id = ? AND session_id = ?",
          userId,
          sessionId,
        );
      } else {
        await db.runAsync(
          "INSERT INTO workout_rest (user_id, session_id, deadline) VALUES (?, ?, ?) ON CONFLICT (user_id, session_id) DO UPDATE SET deadline = excluded.deadline",
          userId,
          sessionId,
          deadline,
        );
      }
      assertActive(signal);
    });
  }

  clearUser = (userId: string) =>
    this.serial(async (db) => {
      await db.runAsync("DELETE FROM workout_rest WHERE user_id = ?", userId);
      await db.runAsync("DELETE FROM set_drafts WHERE user_id = ?", userId);
    });
}
