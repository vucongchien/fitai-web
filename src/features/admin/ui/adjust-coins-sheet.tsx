"use client";

import { Loader2, Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

import { SelectField } from "@/shared/ui/compact-select";
import { FormFeedback, invalidField } from "@/shared/ui/form-feedback";

interface AdjustCoinsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (amount: number, reason: string, note?: string) => void;
  isPending: boolean;
}

export function AdjustCoinsSheet({ isOpen, onClose, onSubmit, isPending }: AdjustCoinsSheetProps) {
  const t = useTranslations("common.adminUsers");
  const tCommon = useTranslations("common");
  const reasonId = useId();
  const feedbackId = useId();
  const amountRef = useRef<HTMLInputElement>(null);
  const [amountInput, setAmountInput] = useState<string>("50");
  const [reasonInput, setReasonInput] = useState<string>("COMPENSATION");
  const [noteInput, setNoteInput] = useState<string>("");
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    const amount = Number(amountInput);
    if (!Number.isInteger(amount) || amount === 0) {
      setValidationError("Vui lòng nhập số lượng xu hợp lệ khác 0 (dương để cộng, âm để trừ)");
      amountRef.current?.focus();
      return;
    }
    onSubmit(amount, reasonInput, noteInput.trim() || undefined);
  };

  return (
    <div className="p-4 rounded-xl border border-neutral-200/80 bg-neutral-50/70 shadow-xs space-y-3 animate-in fade-in duration-150">
      <div className="flex items-center justify-between pb-2 border-b border-neutral-200/60">
        <h4 className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-amber-500" />
          <span>{t("adjustTitle")}</span>
        </h4>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("closeAdjust")}
          className="size-6 rounded-md hover:bg-neutral-200/60 text-neutral-400 hover:text-neutral-700 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="size-3.5" />
        </button>
      </div>

      <FormFeedback id={feedbackId} messages={[validationError]} />

      <form noValidate onSubmit={handleSubmit} className="space-y-2.5 text-xs">
        <div>
          <label
            htmlFor={`${feedbackId}-amount`}
            className="block text-[11px] font-semibold text-neutral-600 mb-1"
          >
            {t("amountLabel")}
          </label>
          <input
            type="number"
            id={`${feedbackId}-amount`}
            ref={amountRef}
            {...invalidField(validationError, feedbackId)}
            value={amountInput}
            onChange={(e) => {
              setAmountInput(e.target.value);
              setValidationError(null);
            }}
            placeholder={t("amountPlaceholder")}
            className="w-full px-3 py-2 rounded-lg bg-white border border-neutral-200 text-neutral-900 font-mono text-xs focus:outline-none focus:border-neutral-400"
            required
          />
        </div>

        <div>
          <label
            htmlFor={reasonId}
            className="block text-[11px] font-semibold text-neutral-600 mb-1"
          >
            {t("reasonLabel")}
          </label>
          <SelectField
            id={reasonId}
            label={t("reasonLabel")}
            value={reasonInput}
            onChange={setReasonInput}
            className="w-full px-3 py-2 rounded-lg bg-white border border-neutral-200 text-neutral-900 text-xs focus:border-neutral-400"
            options={[
              { value: "COMPENSATION", label: t("reasonComp") },
              { value: "ADMIN_ADJUST", label: t("reasonAdmin") },
              { value: "EVENT_REWARD", label: t("reasonEvent") },
              { value: "FRAUD_REVOCATION", label: t("reasonFraud") },
            ]}
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
            {t("auditNoteLabel")}
          </label>
          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder={t("auditNotePlaceholder")}
            className="w-full px-3 py-2 rounded-lg bg-white border border-neutral-200 text-neutral-900 text-xs focus:outline-none focus:border-neutral-400"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200/60">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200/50 cursor-pointer font-semibold transition-colors"
          >
            {tCommon("cancel")}
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="px-4 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
          >
            {isPending && <Loader2 className="size-3 animate-spin" />}
            <span>{t("confirmAdjust")}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
