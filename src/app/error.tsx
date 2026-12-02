"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/shared/ui/button";
import { FeedbackState } from "@/shared/ui/feedback-state";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("common.errors");

  return (
    <main
      className="error-page"
      ref={(node) => {
        if (node) {
          console.error("FITAI route error", { digest: error.digest, message: error.message });
        }
      }}
    >
      <FeedbackState description={t("routeDescription")} title={t("routeTitle")} tone="error" />
      <Button onClick={reset}>{t("tryAgain")}</Button>
    </main>
  );
}
