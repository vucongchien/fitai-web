"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/shared/ui/button";

interface LeaveMatchButtonProps {
  /** Resolves to a message to show when leaving failed, or null once the player is out. */
  onLeave: () => Promise<string | null>;
}

export function LeaveMatchButton({ onLeave }: LeaveMatchButtonProps) {
  const t = useTranslations("challenge.leave");
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function leave() {
    setPending(true);
    setError(null);
    const message = await onLeave();
    if (message) {
      setError(message);
      setConfirming(false);
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-2 text-center">
      {confirming ? (
        <>
          <p className="text-sm text-[var(--color-text-muted)]">{t("confirm")}</p>
          <div className="flex gap-2">
            <Button disabled={pending} onClick={leave} variant="danger">
              {pending ? t("leaving") : t("confirmLeave")}
            </Button>
            <Button disabled={pending} onClick={() => setConfirming(false)} variant="quiet">
              {t("stay")}
            </Button>
          </div>
        </>
      ) : (
        <Button onClick={() => setConfirming(true)} variant="quiet">
          {t("leaveMatch")}
        </Button>
      )}
      {error ? (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
