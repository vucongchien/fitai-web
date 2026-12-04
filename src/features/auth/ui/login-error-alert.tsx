"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

const LOGIN_ERRORS = new Set([
  "callback_failed",
  "invalid_provider",
  "invalid_state",
  "missing_code",
]);

export function LoginErrorAlert() {
  const t = useTranslations("auth");
  const searchParams = useSearchParams();
  const error = searchParams.get("error");

  if (!error) {
    return null;
  }

  const errorMessage = LOGIN_ERRORS.has(error) ? t(`errors.${error}`) : t("errors.fallback");

  return (
    <p className="login-error" role="alert">
      {errorMessage}
    </p>
  );
}
