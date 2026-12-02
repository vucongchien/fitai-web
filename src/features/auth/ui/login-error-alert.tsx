"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

const KNOWN_ERROR_KEYS = new Set([
  "callback_failed",
  "invalid_provider",
  "invalid_state",
  "missing_code",
]);

export function LoginErrorAlert() {
  const searchParams = useSearchParams();
  const t = useTranslations("auth");
  const error = searchParams.get("error");

  if (!error) {
    return null;
  }

  const errorMessage = KNOWN_ERROR_KEYS.has(error)
    ? t(`errors.${error}` as "errors.callback_failed")
    : t("errors.fallback");

  return (
    <p className="login-error" role="alert">
      {errorMessage}
    </p>
  );
}
