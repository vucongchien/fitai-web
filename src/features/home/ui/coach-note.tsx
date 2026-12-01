"use client";

import { Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

interface CoachNoteProps {
  message?: string | null;
  type?: "info" | "recovery" | "warning";
}

export function CoachNote({ message, type = "recovery" }: CoachNoteProps) {
  const t = useTranslations("home.coachNote");
  const [dismissed, setDismissed] = useState(false);
  const dismiss = useCallback(() => setDismissed(true), []);

  if (!message || dismissed) {
    return null;
  }

  return (
    <output className="coach-note-banner" data-type={type}>
      <span aria-hidden="true" className="coach-note-banner__icon">
        <Sparkles size={18} />
      </span>
      <div className="coach-note-banner__content">
        <strong>{t("title")}</strong>
        <p>{message}</p>
      </div>
      <button
        aria-label={t("dismiss")}
        className="coach-note-banner__close"
        onClick={dismiss}
        type="button"
      >
        <X size={15} />
      </button>
    </output>
  );
}
