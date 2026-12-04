"use client";

import { useTranslations } from "next-intl";

import type { AuthFeedback } from "@/features/auth/model/auth-validation";

export function useAuthFeedbackText() {
  const t = useTranslations("auth");
  return (feedback: AuthFeedback | null | undefined): string | null => {
    if (!feedback) {
      return null;
    }
    return "code" in feedback ? t(`formErrors.${feedback.code}`) : feedback.message;
  };
}
