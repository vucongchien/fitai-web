"use client";

import { Eye, EyeOff, Lock, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type FormEvent } from "react";

import { changePasswordAction } from "@/features/auth/server/auth-actions";
import { FormFeedback, invalidField } from "@/shared/ui/form-feedback";

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChangePasswordModal({ open, onClose }: ChangePasswordModalProps) {
  const t = useTranslations("settings.changePassword");
  const tCommon = useTranslations("common");
  const feedbackId = useId();
  const [attempted, setAttempted] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!open) {
    return null;
  }

  const handleClose = () => {
    if (isSubmitting) return;
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
    setAttempted(false);
    setSuccessMessage(null);
    onClose();
  };

  const currentError = oldPassword ? null : "Current password is required.";
  const newError =
    newPassword.length < 8
      ? "Password must be at least 8 characters."
      : oldPassword === newPassword
        ? "New password must be different from current password."
        : null;
  const confirmError = newPassword !== confirmPassword ? "Passwords do not match." : null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    if (currentError || newError || confirmError) {
      setAttempted(true);
      const field = currentError ? "old-password" : newError ? "new-password" : "confirm-password";
      e.currentTarget.querySelector<HTMLInputElement>(`#${field}`)?.focus();
      return;
    }

    setAttempted(false);
    setIsSubmitting(true);
    try {
      const result = await changePasswordAction(oldPassword, newPassword, confirmPassword);
      if (result.success) {
        setSuccessMessage(result.data.message);
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setError(result.error);
      }
    } catch {
      setError("Failed to change password. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[var(--color-action)]" />
            <h3 id="change-password-title" className="text-[16px] font-bold text-neutral-900">
              {t("title")}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t("closeModal")}
            className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <FormFeedback
            id={feedbackId}
            messages={attempted ? [currentError, newError, confirmError] : [error]}
          />
          {successMessage && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] text-emerald-700">
              {successMessage}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="old-password"
              className="block text-[13px] font-semibold text-neutral-700"
            >
              {t("currentPassword")}
            </label>
            <div className="flex items-center rounded-xl border border-neutral-200 bg-neutral-50/50 focus-within:border-[var(--color-action)] focus-within:bg-white">
              <input
                id="old-password"
                {...invalidField(attempted && currentError, feedbackId)}
                type={showOld ? "text" : "password"}
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full flex-1 bg-transparent px-3 py-2.5 text-[14px] text-neutral-900 outline-none"
                placeholder={t("currentPlaceholder")}
              />
              <button
                type="button"
                onClick={() => setShowOld((prev) => !prev)}
                aria-label={showOld ? "Hide current password" : "Show current password"}
                className="shrink-0 pr-3 text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                {showOld ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="new-password"
              className="block text-[13px] font-semibold text-neutral-700"
            >
              {t("newPassword")}
            </label>
            <div className="flex items-center rounded-xl border border-neutral-200 bg-neutral-50/50 focus-within:border-[var(--color-action)] focus-within:bg-white">
              <input
                id="new-password"
                {...invalidField(attempted && newError, feedbackId)}
                type={showNew ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                className="w-full flex-1 bg-transparent px-3 py-2.5 text-[14px] text-neutral-900 outline-none"
                placeholder={t("newPlaceholder")}
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                aria-label={showNew ? "Hide new password" : "Show new password"}
                className="shrink-0 pr-3 text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="confirm-password"
              className="block text-[13px] font-semibold text-neutral-700"
            >
              {t("confirmPassword")}
            </label>
            <div className="flex items-center rounded-xl border border-neutral-200 bg-neutral-50/50 focus-within:border-[var(--color-action)] focus-within:bg-white">
              <input
                id="confirm-password"
                {...invalidField(attempted && confirmError, feedbackId)}
                type={showConfirm ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                className="w-full flex-1 bg-transparent px-3 py-2.5 text-[14px] text-neutral-900 outline-none"
                placeholder={t("confirmPlaceholder")}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                className="shrink-0 pr-3 text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="rounded-xl border border-neutral-200 px-4 py-2 text-[14px] font-semibold text-neutral-600 hover:bg-neutral-50 cursor-pointer disabled:opacity-50"
            >
              {tCommon("cancel")}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-[var(--color-action)] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[var(--color-action-hover)] cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? "Saving..." : "Update Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
