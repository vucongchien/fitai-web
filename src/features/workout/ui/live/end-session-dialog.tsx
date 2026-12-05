"use client";

import { AlertCircle, Flag, HeartPulse } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { AbortReason } from "@/features/workout/model/live-session.types";
import { Button } from "@/shared/ui/button";

export type EndDialogVariant = "menu" | "reason" | "overload" | "empty" | "complete";

const REASONS: { id: AbortReason; label: string; blurb: string }[] = [
  { blurb: "Something hurts — stop now.", id: "pain", label: "Pain or discomfort" },
  { blurb: "No time left today.", id: "out-of-time", label: "Out of time" },
  { blurb: "Not feeling it — that is fine.", id: "uncomfortable", label: "Doesn't feel right" },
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
  const t = useTranslations("live.endDialogUi");
  const [view, setView] = useState<EndDialogVariant>(variant);
  const [reason, setReason] = useState<AbortReason | null>(null);

  if (view === "overload") {
    return (
      <Dialog label={t("overload.kicker")}>
        <div className="end-dialog__mark end-dialog__mark--warn" aria-hidden="true">
          <AlertCircle size={24} />
        </div>
        <h2>{t("overload.title")}</h2>
        <p>{t("overload.body", { pct: Math.round(loadRatio * 100) })}</p>
        <Button onClick={() => onFinish(true)} size="large">
          {t("overload.saveAndAddRest")}
        </Button>
        <button className="text-action" onClick={onClose} type="button">
          {t("overload.keepTraining")}
        </button>
      </Dialog>
    );
  }

  if (view === "empty") {
    return (
      <Dialog label={t("cancel.kicker")}>
        <div className="end-dialog__mark" aria-hidden="true">
          <Flag size={24} />
        </div>
        <h2>{t("cancel.title")}</h2>
        <p>{t("cancel.body")}</p>
        <Button onClick={() => onAbort("out-of-time")} size="large" variant="danger">
          {t("cancel.confirm")}
        </Button>
        <button className="text-action" onClick={onClose} type="button">
          {t("cancel.back")}
        </button>
      </Dialog>
    );
  }

  if (view === "reason") {
    return (
      <Dialog label={t("stop.kicker")}>
        <div className="end-dialog__mark end-dialog__mark--warn" aria-hidden="true">
          <HeartPulse size={24} />
        </div>
        <h2>{t("stop.title")}</h2>
        <p>{t("stop.body")}</p>

        <div className="end-dialog__reasons">
          {REASONS.map((entry) => (
            <button
              aria-pressed={reason === entry.id}
              data-active={reason === entry.id || undefined}
              key={entry.id}
              onClick={() => setReason(entry.id)}
              type="button"
            >
              <strong>{entry.label}</strong>
              <span>{entry.blurb}</span>
            </button>
          ))}
        </div>

        {reason === "pain" ? (
          <p className="end-dialog__note">{t("stop.painBody")}</p>
        ) : null}
        {reason !== null && reason !== "pain" ? (
          <p className="end-dialog__note">{t("stop.restBody")}</p>
        ) : null}

        <Button
          disabled={reason === null}
          onClick={() => reason && onAbort(reason)}
          size="large"
          variant="danger"
        >
          {t("stop.confirm")}
        </Button>
        <button className="text-action" onClick={onClose} type="button">
          {t("cancel.back")}
        </button>
      </Dialog>
    );
  }

  // The confirmation behind the Back button, whenever any set is logged. It used
  // To be a celebration screen — thumbs-up, calorie estimate, "Next Challenge" —
  // Which said the same thing as the summary, less accurately. Now it just asks
  // The question Back raises, and offers the three honest answers: save it, stop
  // Early without saving, or carry on.
  return (
    <Dialog label={t("finish.kicker")}>
      <div className="end-dialog__mark" aria-hidden="true">
        <Flag size={24} />
      </div>
      <h2>{t("finish.title")}</h2>
      <p>{t("finish.body", { count: totalSets })}</p>
      <Button onClick={() => onFinish(false)} size="large">
        {t("finish.confirm")}
      </Button>
      <button className="text-action" onClick={onClose} type="button">
        {t("overload.keepTraining")}
      </button>
      {/* Stopping early is a different outcome from finishing — it must not be
          reachable only by finishing first. */}
      <button className="end-dialog__quiet" onClick={() => setView("reason")} type="button">
        {t("finish.stopWithoutSaving")}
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
      {/* The grab handle went with the bottom-sheet position: a centred dialog
          cannot be dragged anywhere, so a drag affordance was a lie. */}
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
