// @vitest-environment node
import { mkdtempSync, rmSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { expect, it } from "vitest";

import { FormDraftStore, type FormDatabase } from "../../apps/mobile/src/forms/draft-store";

it("keeps uncertain forms across reopen, isolates accounts and serializes logout cleanup", async () => {
  const directory = mkdtempSync(path.join(tmpdir(), "fitai-forms-"));
  const file = path.join(directory, "forms.db");
  const databases: DatabaseSync[] = [];
  function connect(): FormDatabase {
    const sqlite = new DatabaseSync(file);
    databases.push(sqlite);
    return {
      execAsync: async (sql) => {
        sqlite.exec(sql);
      },
      getFirstAsync: async <T>(sql: string, ...params: string[]) =>
        (sqlite.prepare(sql).get(...params) as T | undefined) ?? null,
      runAsync: async (sql, ...params) => ({
        changes: Number(sqlite.prepare(sql).run(...params).changes),
      }),
    };
  }
  try {
    const signal = new AbortController();
    const first = new FormDraftStore(async () => connect());
    const values = { name: "Meal", calories: "45," };
    await first.write("a", "meal", { values, state: "draft" }, signal.signal);
    await first.write("b", "meal", { values: { name: "Other" }, state: "draft" }, signal.signal);
    await first.write("a", "meal", { values, state: "uncertain" }, signal.signal);
    const reopened = new FormDraftStore(async () => connect());
    expect(await reopened.read("a", "meal", signal.signal)).toEqual({ values, state: "uncertain" });
    await expect(
      reopened.write("a", "meal", { values: { name: "Duplicate" }, state: "draft" }, signal.signal),
    ).rejects.toThrow("awaiting server confirmation");
    await reopened.remove("a", "meal", { name: "stale" }, signal.signal);
    expect((await reopened.read("a", "meal", signal.signal))?.state).toBe("uncertain");
    await reopened.reject("a", "meal", values, signal.signal);
    await reopened.write(
      "a",
      "meal",
      { values: { name: "Corrected" }, state: "draft" },
      signal.signal,
    );
    const cleanup = reopened.clearUser("a");
    signal.abort();
    await expect(
      reopened.write("a", "meal", { values, state: "draft" }, signal.signal),
    ).rejects.toThrow("Account changed");
    await cleanup;
    const next = new AbortController().signal;
    expect(await reopened.read("a", "meal", next)).toBeUndefined();
    expect((await reopened.read("b", "meal", next))?.values.name).toBe("Other");
  } finally {
    for (const database of databases) database.close();
    for (const name of ["forms.db", "forms.db-wal", "forms.db-shm"])
      rmSync(path.join(directory, name), { force: true });
    rmdirSync(directory);
  }
});
