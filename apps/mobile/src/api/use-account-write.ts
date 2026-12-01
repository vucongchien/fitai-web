import { Code, ConnectError } from "@connectrpc/connect";
import { useRef, useState } from "react";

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
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");

  async function run<T>(
    send: (signal: AbortSignal | undefined) => Promise<T>,
    accepted: (value: T) => void,
  ) {
    if (busy.current || uncertain || accountSignal?.aborted) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const response = await send(accountSignal);
      if (!accountSignal?.aborted) accepted(response);
    } catch (cause) {
      if (accountSignal?.aborted) return;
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
      busy.current = false;
      if (!accountSignal?.aborted) setPending(false);
    }
  }

  return { run, pending, uncertain, error, locked: pending || uncertain };
}
