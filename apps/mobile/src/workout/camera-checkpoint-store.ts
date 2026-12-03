import { fromBinary, toBinary } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import {
  LogWorkoutSetRequestSchema,
  type LogWorkoutSetRequest,
} from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import type { EdgeCheckpoint } from "@fitai/motion/edge-checkpoint";

import type { DraftDatabase } from "./draft-store";

export type CameraKey = { sessionId: string; exerciseId: string; setNumber: number };
export type CameraCheckpoint = {
  request: LogWorkoutSetRequest;
  tracker: EdgeCheckpoint;
  frames: number;
  valid: number;
};
function active(signal: AbortSignal) {
  if (signal.aborted) throw new ConnectError("Session changed", Code.Canceled);
}
const keyOf = (key: CameraKey) => JSON.stringify([key.sessionId, key.exerciseId, key.setNumber]);
const retentionMs = 24 * 60 * 60_000;

export class CameraCheckpointStore {
  private database?: Promise<DraftDatabase>;
  private work: Promise<unknown> = Promise.resolve();
  constructor(private readonly connect: () => Promise<DraftDatabase>) {}
  private open() {
    if (!this.database) {
      const opening = this.connect().then(async (database) => {
        await database.execAsync(
          "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS camera_checkpoints (user_id TEXT NOT NULL, camera_key TEXT NOT NULL, session_id TEXT NOT NULL, request BLOB NOT NULL, tracker TEXT NOT NULL, frames INTEGER NOT NULL, valid INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY(user_id,camera_key));",
        );
        return database;
      });
      this.database = opening;
      void opening.catch(() => {
        if (this.database === opening) this.database = undefined;
      });
    }
    return this.database;
  }
  private serial<T>(operation: (db: DraftDatabase) => Promise<T>) {
    const result = this.work.catch(() => undefined).then(async () => operation(await this.open()));
    this.work = result;
    return result;
  }
  latestForSession(userId: string, sessionId: string, signal: AbortSignal) {
    return this.serial(async (db): Promise<CameraKey | undefined> => {
      active(signal);
      const row = await db.getFirstAsync<{ camera_key: string }>(
        "SELECT camera_key FROM camera_checkpoints WHERE user_id=? AND session_id=? AND updated_at>=? ORDER BY updated_at DESC LIMIT 1",
        userId,
        sessionId,
        String(Date.now() - retentionMs),
      );
      active(signal);
      if (!row) return;
      const value: unknown = JSON.parse(row.camera_key);
      if (!Array.isArray(value) || value.length !== 3) return;
      const [storedSessionId, exerciseId, setNumber] = value;
      if (
        storedSessionId !== sessionId ||
        typeof exerciseId !== "string" ||
        !Number.isSafeInteger(setNumber) ||
        setNumber < 1
      )
        return;
      return { sessionId, exerciseId, setNumber };
    });
  }
  read(userId: string, key: CameraKey, signal: AbortSignal) {
    return this.serial(async (db): Promise<CameraCheckpoint | undefined> => {
      active(signal);
      const row = await db.getFirstAsync<{
        request: Uint8Array;
        tracker: string;
        frames: number;
        valid: number;
        updated_at: number;
      }>(
        "SELECT request, tracker, frames, valid, updated_at FROM camera_checkpoints WHERE user_id=? AND camera_key=?",
        userId,
        keyOf(key),
      );
      active(signal);
      if (!row) return;
      const request = fromBinary(LogWorkoutSetRequestSchema, row.request);
      if (
        keyOf(request) !== keyOf(key) ||
        !Number.isSafeInteger(row.frames) ||
        !Number.isSafeInteger(row.valid) ||
        row.valid < 0 ||
        row.valid > row.frames ||
        row.tracker.length > 1_000_000 ||
        !Number.isSafeInteger(row.updated_at) ||
        row.updated_at <= 0 ||
        Date.now() - row.updated_at > retentionMs ||
        Date.now() < row.updated_at
      )
        throw new Error(
          "Saved camera progress needs review. Discard it explicitly to start fresh.",
        );
      return { request, tracker: JSON.parse(row.tracker), frames: row.frames, valid: row.valid };
    });
  }
  write(userId: string, checkpoint: CameraCheckpoint, signal: AbortSignal) {
    return this.serial(async (db) => {
      active(signal);
      const tracker = JSON.stringify(checkpoint.tracker);
      if (tracker.length > 1_000_000) throw new Error("Camera progress is too large to save.");
      await db.runAsync(
        "INSERT INTO camera_checkpoints(user_id,camera_key,session_id,request,tracker,frames,valid,updated_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(user_id,camera_key) DO UPDATE SET request=excluded.request,tracker=excluded.tracker,frames=excluded.frames,valid=excluded.valid,updated_at=excluded.updated_at",
        userId,
        keyOf(checkpoint.request),
        checkpoint.request.sessionId,
        toBinary(LogWorkoutSetRequestSchema, checkpoint.request),
        tracker,
        String(checkpoint.frames),
        String(checkpoint.valid),
        String(Date.now()),
      );
      active(signal);
    });
  }
  remove(userId: string, key: CameraKey, signal: AbortSignal) {
    return this.serial(async (db) => {
      active(signal);
      await db.runAsync(
        "DELETE FROM camera_checkpoints WHERE user_id=? AND camera_key=?",
        userId,
        keyOf(key),
      );
    });
  }
  clearSession(userId: string, sessionId: string, signal: AbortSignal) {
    return this.serial(async (db) => {
      active(signal);
      await db.runAsync(
        "DELETE FROM camera_checkpoints WHERE user_id=? AND session_id=?",
        userId,
        sessionId,
      );
    });
  }
  clearUser(userId: string) {
    return this.serial(async (db) => {
      await db.runAsync("DELETE FROM camera_checkpoints WHERE user_id=?", userId);
    });
  }
}
