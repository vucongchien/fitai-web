import { Code, ConnectError } from "@connectrpc/connect";

export type FormValues = Record<string, string>;
export type FormDraft = { values: FormValues; state: "draft" | "uncertain" };
export interface FormDatabase {
  execAsync(sql: string): Promise<void>;
  getFirstAsync<T>(sql: string, ...params: string[]): Promise<T | null>;
  runAsync(sql: string, ...params: string[]): Promise<{ changes: number }>;
}
function active(signal: AbortSignal) {
  if (signal.aborted) throw new ConnectError("Account changed", Code.Canceled);
}
export class FormDraftStore {
  private database?: Promise<FormDatabase>;
  private work: Promise<unknown> = Promise.resolve();
  constructor(private readonly connect: () => Promise<FormDatabase>) {}
  private open() {
    if (!this.database) {
      const opening = (async () => {
        const database = await this.connect();
        await database.execAsync(
          "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS form_drafts (user_id TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('draft','uncertain')), PRIMARY KEY(user_id,kind));",
        );
        return database;
      })();
      this.database = opening;
      void opening.catch(() => {
        if (this.database === opening) this.database = undefined;
      });
    }
    return this.database;
  }
  private serial<T>(operation: (database: FormDatabase) => Promise<T>) {
    const result = this.work.catch(() => undefined).then(async () => operation(await this.open()));
    this.work = result;
    return result;
  }
  read(userId: string, kind: string, signal: AbortSignal) {
    return this.serial(async (database): Promise<FormDraft | undefined> => {
      active(signal);
      const row = await database.getFirstAsync<{ payload: string; state: FormDraft["state"] }>(
        "SELECT payload, state FROM form_drafts WHERE user_id=? AND kind=?",
        userId,
        kind,
      );
      active(signal);
      if (!row) return;
      const values: unknown = JSON.parse(row.payload);
      if (
        !values ||
        typeof values !== "object" ||
        Array.isArray(values) ||
        Object.values(values).some((value) => typeof value !== "string")
      )
        throw new Error("The saved form needs review before it can be restored.");
      return { values: values as FormValues, state: row.state };
    });
  }
  write(userId: string, kind: string, draft: FormDraft, signal: AbortSignal) {
    const payload = JSON.stringify(draft.values);
    if (payload.length > 65536)
      return Promise.reject(new Error("This draft is too large to keep on the device."));
    return this.serial(async (database) => {
      active(signal);
      const result = await database.runAsync(
        "INSERT INTO form_drafts(user_id,kind,payload,state) VALUES (?,?,?,?) ON CONFLICT(user_id,kind) DO UPDATE SET payload=excluded.payload,state=excluded.state WHERE form_drafts.state='draft'",
        userId,
        kind,
        payload,
        draft.state,
      );
      active(signal);
      if (!result.changes)
        throw new Error(
          "This form is awaiting server confirmation. Review your latest records first.",
        );
    });
  }
  reject(userId: string, kind: string, values: FormValues, signal: AbortSignal) {
    return this.serial(async (database) => {
      active(signal);
      await database.runAsync(
        "UPDATE form_drafts SET state='draft' WHERE user_id=? AND kind=? AND payload=?",
        userId,
        kind,
        JSON.stringify(values),
      );
      active(signal);
    });
  }
  remove(userId: string, kind: string, values: FormValues, signal: AbortSignal) {
    return this.serial(async (database) => {
      active(signal);
      await database.runAsync(
        "DELETE FROM form_drafts WHERE user_id=? AND kind=? AND payload=?",
        userId,
        kind,
        JSON.stringify(values),
      );
      active(signal);
    });
  }
  clearUser = (userId: string) =>
    this.serial(async (database) => {
      await database.runAsync("DELETE FROM form_drafts WHERE user_id=?", userId);
    });
}
