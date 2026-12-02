import { Code, ConnectError } from "@connectrpc/connect";
import { useEffect, useRef, useState } from "react";

import { useAuth } from "../auth/provider";

export function outcomeUnknown(cause: unknown) {
  return ![
    Code.InvalidArgument,
    Code.Unauthenticated,
    Code.PermissionDenied,
    Code.NotFound,
    Code.AlreadyExists,
    Code.FailedPrecondition,
    Code.OutOfRange,
    Code.Unimplemented,
  ].includes(ConnectError.from(cause).code);
}

export function useAccountWrite() {
  const { accountSignal } = useAuth();
  const busy = useRef(false);
  const active = useRef(new Set<AbortController>());
  useEffect(() => {
    const calls = active.current;
    return () => {
      for (const call of calls) call.abort();
      calls.clear();
    };
  }, []);
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");

  async function run<T>(
    send: (signal: AbortSignal | undefined) => Promise<T>,
    accepted: (value: T) => void,
  ) {
    if (busy.current || uncertain || accountSignal?.aborted) return;
    busy.current = true;
    const controller = new AbortController();
    active.current.add(controller);
    const cancel = () => controller.abort();
    accountSignal?.addEventListener("abort", cancel, { once: true });
    const signal = controller.signal;
    setPending(true);
    setError("");
    try {
      const response = await send(signal);
      if (!signal.aborted && !accountSignal?.aborted) accepted(response);
    } catch (cause) {
      if (signal.aborted || accountSignal?.aborted) return;
      const failure = ConnectError.from(cause);
      setUncertain(outcomeUnknown(cause));
      setError(
        outcomeUnknown(cause)
          ? "The response was lost. This change may have been saved. Check your latest data before starting another entry."
          : failure.code === Code.Unimplemented
            ? "This action is not available yet."
            : failure.rawMessage || "Could not save this change.",
      );
    } finally {
      accountSignal?.removeEventListener("abort", cancel);
      active.current.delete(controller);
      busy.current = false;
      if (!signal.aborted && !accountSignal?.aborted) setPending(false);
    }
  }

  function resetAfterReview() {
    if (busy.current) return;
    setUncertain(false);
    setError("");
  }
  return { run, pending, uncertain, error, locked: pending || uncertain, resetAfterReview };
}
