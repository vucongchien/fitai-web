"use client";

import { CheckCircle2, ShieldAlert, Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";

import type { AIAdjustmentContext } from "@/features/roadmap/model/ai-adjustment-store";
import { Button } from "@/shared/ui/button";

interface AIChangesModalProps {
  isOpen: boolean;
  onClose: () => void;
  context: AIAdjustmentContext | null;
}

export function AIChangesModal({ isOpen, onClose, context }: AIChangesModalProps) {
  const t = useTranslations("workout");

  if (!isOpen || !context) {
    return null;
  }

  const getTitle = () => {
    switch (context.reason) {
      case "injury_reported":
        return t("aiAdjustment.modal.titleInjuryReported");
      case "injury_recovered":
        return t("aiAdjustment.modal.titleInjuryRecovered");
      case "profile_updated":
        return t("aiAdjustment.modal.titleProfileUpdated");
      default:
        return t("aiAdjustment.modal.titleDefault");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="bg-[var(--color-surface)] rounded-[var(--radius-card)] p-6 max-w-lg w-full shadow-2xl space-y-5 border border-[var(--color-border)] relative">
        <button
          type="button"
          onClick={onClose}
          aria-label={t("aiAdjustment.modal.closeAria")}
          className="absolute top-4 right-4 p-1.5 rounded-[var(--radius-input)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 pr-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-input)] bg-[var(--color-action-soft)] text-[var(--color-action)] shrink-0">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[var(--color-text)] font-display">
              {getTitle()}
            </h3>
            <p className="text-xs text-[var(--color-text-muted)]">
              {t("aiAdjustment.modal.subtitle")}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {context.muscleGroup && (
            <div className="p-3.5 rounded-[var(--radius-input)] bg-[var(--color-danger-soft)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] flex items-center gap-3">
              <ShieldAlert className="h-5 w-5 text-[var(--color-danger)] shrink-0" />
              <div className="text-xs">
                <span className="font-bold text-[var(--color-text)]">
                  {t("aiAdjustment.modal.targetAreaLabel")}{" "}
                </span>
                <span className="text-[var(--color-danger)] font-semibold">
                  {context.muscleGroup}
                </span>
                <p className="text-[var(--color-text-muted)] mt-0.5">
                  {t("aiAdjustment.modal.targetAreaDescription")}
                </p>
              </div>
            </div>
          )}

          <div className="rounded-[var(--radius-input)] border border-[var(--color-border)] divide-y divide-[var(--color-border)] text-xs">
            <div className="p-3.5 flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[var(--color-recovery-strong)] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[var(--color-text)]">
                  {t("aiAdjustment.modal.ruleSafetyTitle")}
                </strong>
                <p className="text-[var(--color-text-muted)] mt-0.5">
                  {t("aiAdjustment.modal.ruleSafetyDescription")}
                </p>
              </div>
            </div>

            <div className="p-3.5 flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[var(--color-recovery-strong)] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[var(--color-text)]">
                  {t("aiAdjustment.modal.ruleHistoryTitle")}
                </strong>
                <p className="text-[var(--color-text-muted)] mt-0.5">
                  {t("aiAdjustment.modal.ruleHistoryDescription")}
                </p>
              </div>
            </div>

            <div className="p-3.5 flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[var(--color-recovery-strong)] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[var(--color-text)]">
                  {t("aiAdjustment.modal.ruleVolumeTitle")}
                </strong>
                <p className="text-[var(--color-text-muted)] mt-0.5">
                  {t("aiAdjustment.modal.ruleVolumeDescription")}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button type="button" onClick={onClose} className="w-full sm:w-auto" variant="primary">
            {t("aiAdjustment.modal.closeButton")}
          </Button>
        </div>
      </div>
    </div>
  );
}
