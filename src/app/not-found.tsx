import { createTranslator } from "next-intl";
import { Suspense } from "react";

import { loadNamespaceMessages } from "@/shared/i18n/load-messages";
import { getRequestLocale } from "@/shared/i18n/server";
import { FeedbackState } from "@/shared/ui/feedback-state";

async function NotFoundContent() {
  const locale = await getRequestLocale();
  const messages = await loadNamespaceMessages(locale, ["common"]);
  const t = createTranslator({
    locale,
    messages,
    namespace: "common",
  }) as (key: string) => string;

  return (
    <main className="error-page">
      <FeedbackState
        actionHref="/home"
        actionLabel={t("errors.returnHome")}
        description={t("errors.notFoundDescription")}
        title={t("errors.notFoundTitle")}
      />
    </main>
  );
}

export default function NotFound() {
  return (
    <Suspense fallback={null}>
      <NotFoundContent />
    </Suspense>
  );
}
