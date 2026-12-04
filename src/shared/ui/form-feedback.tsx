"use client";

import { useCallback } from "react";

import { toast } from "@/shared/ui/toast";

export function invalidField(invalid: boolean | string | null | undefined, feedbackId: string) {
  return invalid ? { "aria-invalid": true as const, "aria-describedby": feedbackId } : {};
}

export function FormFeedback({
  id,
  messages,
}: {
  id: string;
  messages: readonly (string | null | undefined | false)[];
}) {
  const message = [...new Set(messages.filter(Boolean))].join("\n");

  const notify = useCallback(
    (element: HTMLSpanElement | null) => {
      if (!element) {
        return;
      }
      const toastId = toast.error(message);
      return () => toast.dismiss(toastId, { immediate: true });
    },
    [message],
  );

  return message ? (
    <span className="sr-only" id={id} ref={notify}>
      {message}
    </span>
  ) : null;
}
