import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { createTranslator, type AbstractIntlMessages } from "next-intl";

import { loadNamespaceMessages } from "@/shared/i18n/load-messages";
import { getRequestLocale } from "@/shared/i18n/server";
import { BrandMark } from "@/shared/ui/brand-mark";

export async function LandingClosingCta() {
  const locale = await getRequestLocale();
  const messages = await loadNamespaceMessages(locale, ["landing"]);
  const t = createTranslator({
    locale,
    messages: messages as AbstractIntlMessages,
    namespace: "landing",
  });

  return (
    <footer className="fl-footer">
      <div className="fl-container fl-closing-inner">
        <div className="fl-closing-copy">
          <h2 className="fl-h2">{t("closingCta.heading")}</h2>
          <div className="fl-hero-actions">
            <Link className="fl-btn fl-btn-primary" href="/login">
              {t("closingCta.startPlan")} <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="fl-btn fl-btn-secondary" href="/home">
              {t("closingCta.openToday")}
            </Link>
          </div>
        </div>

        <div className="fl-footer-meta">
          <BrandMark />
          <p className="fl-disclaimer">{t("footer.disclaimer")}</p>
        </div>
      </div>
    </footer>
  );
}
