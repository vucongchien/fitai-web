"use client";

import { Timer } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

import { cancelActiveSessionAction } from "@/features/roadmap/server/cancel-active-session-action";
import { Button, buttonVariants } from "@/shared/ui/button";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

interface ActiveSessionConflictBannerProps {
  sessionId: string;
  /** Omit when the open session has no page to return to. */
  continueHref?: string;
  /** Omit to reload the current page after the cancel. */
  afterCancelHref?: string;
}

export function ActiveSessionConflictBanner({
  sessionId,
  continueHref,
  afterCancelHref,
}: ActiveSessionConflictBannerProps) {
  const t = useTranslations("workout");
  const router = useRouter();
  const titleId = useId();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function askToConfirm() {
    setError(null);
    setConfirming(true);
  }

  function handleConfirmCancel() {
    startTransition(async () => {
      const result = await cancelActiveSessionAction(sessionId);
      if (result.ok) {
        if (afterCancelHref) router.replace(afterCancelHref);
        else router.refresh();
        return;
      }
      setConfirming(false);
      setError(result.message);
    });
  }

  return (
    <section
      aria-labelledby={titleId}
      className="mb-4 w-full rounded-[var(--radius-surface)] border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 text-[var(--color-text)]"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="shrink-0 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-[var(--color-action)]">
            <Timer aria-hidden="true" className="h-5 w-5" />
          </div>
          <div>
            <h2 id={titleId} className="text-sm font-semibold">
              {t("conflict.title")}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)] sm:text-sm">
              {confirming ? t("conflict.confirmDescription") : t("conflict.defaultDescription")}
            </p>
          </div>
        </div>
        {confirming ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="danger" onClick={handleConfirmCancel} loading={isPending}>
              {t("conflict.confirmCancelButton")}
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={isPending}>
              {t("conflict.keepButton")}
            </Button>
          </div>
        ) : (
          <div className="flex shrink-0 flex-wrap gap-2">
            {continueHref ? (
              <Link
                href={continueHref}
                className={buttonVariants({ variant: "primary" })}
                transitionTypes={NAV_FORWARD}
              >
                <span className="ui-button__label">{t("conflict.continueButton")}</span>
              </Link>
            ) : null}
            <Button variant="secondary" onClick={askToConfirm}>
              {t("conflict.cancelButton")}
            </Button>
          </div>
        )}
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-[var(--color-danger)]">
          {error}
        </p>
      ) : null}
    </section>
  );
}
