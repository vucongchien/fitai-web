"use client";

import { AlertCircle, Flag, HeartPulse } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { AbortReason } from "@/features/workout/model/live-session.types";
import { Button } from "@/shared/ui/button";

export type EndDialogVariant = "menu" | "reason" | "overload" | "empty" | "complete";

const REASON_KEYS: { id: AbortReason; key: "pain" | "outOfTime" | "uncomfortable" }[] = [
  { id: "pain", key: "pain" },
  { id: "out-of-time", key: "outOfTime" },
  { id: "uncomfortable", key: "uncomfortable" },
];

export function EndSessionDialog(props: {
  variant: EndDialogVariant;
  loadRatio: number;
  totalSets?: number;
  onClose: () => void;
  onFinish: (confirmOverload: boolean) => void;
  onAbort: (reason: AbortReason) => void;
}) {
  return <EndSessionDialogContent key={props.variant} {...props} />;
}

function EndSessionDialogContent({
  loadRatio,
  onAbort,
  onClose,
  onFinish,
  totalSets = 0,
  variant,
}: {
  variant: EndDialogVariant;
  loadRatio: number;
  totalSets?: number;
  onClose: () => void;
  onFinish: (confirmOverload: boolean) => void;
  onAbort: (reason: AbortReason) => void;
}) {
  const t = useTranslations("live");
  const [view, setView] = useState<EndDialogVariant>(variant);
  const [reason, setReason] = useState<AbortReason | null>(null);

  if (view === "overload") {
    return (
      <Dialog label={t("live.endDialog.overloadAria")}>
        <div className="end-dialog__mark end-dialog__mark--warn" aria-hidden="true">
          <AlertCircle size={24} />
        </div>
        <h2>{t("live.endDialog.overloadTitle")}</h2>
        <p>{t("live.endDialog.overloadBody", { percent: Math.round(loadRatio * 100) })}</p>
        <Button onClick={() => onFinish(true)} size="large">
          {t("live.endDialog.overloadSave")}
        </Button>
        <button className="text-action" onClick={onClose} type="button">
          {t("live.endDialog.keepTraining")}
        </button>
      </Dialog>
    );
  }

  if (view === "empty") {
    return (
      <Dialog label={t("live.endDialog.emptyAria")}>
        <div className="end-dialog__mark" aria-hidden="true">
          <Flag size={24} />
        </div>
        <h2>{t("live.endDialog.emptyTitle")}</h2>
        <p>{t("live.endDialog.emptyBody")}</p>
        <Button onClick={() => onAbort("out-of-time")} size="large" variant="danger">
          {t("live.endDialog.cancelWorkout")}
        </Button>
        <button className="text-action" onClick={onClose} type="button">
          {t("live.endDialog.backToSession")}
        </button>
      </Dialog>
    );
  }

  if (view === "reason") {
    return (
      <Dialog label={t("live.endDialog.reasonAria")}>
        <div className="end-dialog__mark end-dialog__mark--warn" aria-hidden="true">
          <HeartPulse size={24} />
        </div>
        <h2>{t("live.endDialog.reasonTitle")}</h2>
        <p>{t("live.endDialog.reasonBody")}</p>

        <div className="end-dialog__reasons">
          {REASON_KEYS.map((entry) => (
            <button
              aria-pressed={reason === entry.id}
              data-active={reason === entry.id || undefined}
              key={entry.id}
              onClick={() => setReason(entry.id)}
              type="button"
            >
              <strong>{t(`live.endDialog.reasons.${entry.key}.label`)}</strong>
              <span>{t(`live.endDialog.reasons.${entry.key}.blurb`)}</span>
            </button>
          ))}
        </div>

        {reason === "pain" ? (
          <p className="end-dialog__note">{t("live.endDialog.painNote")}</p>
        ) : null}
        {reason !== null && reason !== "pain" ? (
          <p className="end-dialog__note">{t("live.endDialog.restNote")}</p>
        ) : null}

        <Button
          disabled={reason === null}
          onClick={() => reason && onAbort(reason)}
          size="large"
          variant="danger"
        >
          {t("live.endDialog.endSession")}
        </Button>
        <button className="text-action" onClick={onClose} type="button">
          {t("live.endDialog.backToSession")}
        </button>
      </Dialog>
    );
  }

  return (
    <Dialog label={t("live.endDialog.finishAria")}>
      <div className="end-dialog__mark" aria-hidden="true">
        <Flag size={24} />
      </div>
      <h2>{t("live.endDialog.finishTitle")}</h2>
      <p>
        {totalSets === 1
          ? t("live.endDialog.finishBodySingular")
          : t("live.endDialog.finishBodyPlural", { count: totalSets })}
      </p>
      <Button onClick={() => onFinish(false)} size="large">
        {t("live.endDialog.finishAndSave")}
      </Button>
      <button className="text-action" onClick={onClose} type="button">
        {t("live.endDialog.keepTraining")}
      </button>
      <button className="end-dialog__quiet" onClick={() => setView("reason")} type="button">
        {t("live.endDialog.stopWithoutSaving")}
      </button>
    </Dialog>
  );
}

function Dialog({
  children,
  label,
  onClose,
}: {
  children: React.ReactNode;
  label: string;
  onClose?: () => void;
}) {
  return (
    <div
      aria-label={label}
      aria-modal="true"
      className="live-sheet live-sheet--dialog"
      role="dialog"
      onClick={onClose}
      style={{ cursor: onClose ? "pointer" : "default" }}
    >
      <div
        className="end-dialog"
        onClick={(e) => e.stopPropagation()}
        style={{ cursor: "default" }}
      >
        {children}
      </div>
    </div>
  );
}
