import { Code, ConnectError } from "@connectrpc/connect";
import { useEffect, useRef, useState } from "react";

import { outcomeUnknown, useAccountWrite } from "../api/use-account-write";
import { useAuth } from "../auth/provider";
import type { FormValues } from "./draft-store";
import { formDrafts } from "./drafts";

export function usePersistentForm<T extends FormValues>(
  kind: "metrics" | "post" | `meal:${string}`,
  initial: T,
) {
  const { userId, accountSignal } = useAuth();
  const writer = useAccountWrite();
  const initialValue = useRef(initial);
  const current = useRef(initial);
  const [value, setValue] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    accountSignal?.addEventListener("abort", cancel, { once: true });
    async function restore() {
      if (!userId || !accountSignal || accountSignal.aborted) return;
      const saved = await formDrafts.read(userId, kind, controller.signal);
      if (controller.signal.aborted) return;
      if (saved) {
        const restored = Object.fromEntries(
          Object.keys(initialValue.current).map((name) => [
            name,
            saved.values[name] ?? initialValue.current[name],
          ]),
        ) as T;
        current.current = restored;
        setValue(restored);
        setUncertain(saved.state === "uncertain");
      }
      setLoading(false);
    }
    void restore().catch(() => {
      if (!controller.signal.aborted)
        setError(
          "The saved form could not be loaded. Reopen this screen before entering another record.",
        );
    });
    return () => {
      controller.abort();
      accountSignal?.removeEventListener("abort", cancel);
    };
  }, [userId, accountSignal, kind]);
  const locked = writer.locked || loading || uncertain || !!error;
  function change(patch: Partial<T>) {
    if (locked || !userId || !accountSignal) return;
    const next = { ...current.current, ...patch };
    current.current = next;
    setValue(next);
    void formDrafts
      .write(userId, kind, { values: next, state: "draft" }, accountSignal)
      .catch(() => {
        if (!accountSignal.aborted)
          setError(
            "Your changes could not be kept on this device. Reopen this screen before saving.",
          );
      });
  }
  async function run<R>(
    send: (signal: AbortSignal | undefined) => Promise<R>,
    accepted: (response: R) => void,
  ) {
    if (locked || !userId || !accountSignal) return;
    const snapshot = { ...current.current };
    await writer.run(async (signal) => {
      if (!signal || signal.aborted) throw new ConnectError("Account changed", Code.Canceled);
      try {
        await formDrafts.write(userId, kind, { values: snapshot, state: "uncertain" }, signal);
      } catch {
        throw new ConnectError(
          "The draft could not be kept safely. Reopen this screen before saving.",
          Code.FailedPrecondition,
        );
      }
      setUncertain(true);
      try {
        const response = await send(signal);
        await formDrafts.remove(userId, kind, snapshot, signal);
        if (!signal.aborted) setUncertain(false);
        return response;
      } catch (cause) {
        if (!signal.aborted && !outcomeUnknown(cause)) {
          await formDrafts.reject(userId, kind, snapshot, signal);
          setUncertain(false);
        }
        throw cause;
      }
    }, accepted);
  }
  async function discard() {
    if (!userId || !accountSignal || writer.pending || accountSignal.aborted) return;
    try {
      const saved = await formDrafts.read(userId, kind, accountSignal);
      if (saved) await formDrafts.remove(userId, kind, saved.values, accountSignal);
      if (accountSignal.aborted) return;
      current.current = initialValue.current;
      setValue(initialValue.current);
      setUncertain(false);
      setError("");
      writer.resetAfterReview();
    } catch {
      if (!accountSignal.aborted)
        setError("The draft could not be removed. Reopen this screen and review it.");
    }
  }
  return {
    value,
    change,
    discard,
    loading,
    write: {
      run,
      pending: writer.pending,
      uncertain: uncertain || writer.uncertain,
      locked,
      error: error || writer.error,
    },
  };
}
