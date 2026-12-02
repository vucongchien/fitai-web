import { createTranslator, type AbstractIntlMessages } from "next-intl";

import { loadNamespaceMessages } from "@/shared/i18n/load-messages";
import { getRequestLocale } from "@/shared/i18n/server";

const USER_GROUP_PLAN_KEYS = ["beginners", "fatLoss", "muscleGain", "busy"] as const;

export async function AdaptiveRoadmapSection() {
  const locale = await getRequestLocale();
  const messages = await loadNamespaceMessages(locale, ["landing"]);
  const t = createTranslator({
    locale,
    messages: messages as AbstractIntlMessages,
    namespace: "landing",
  });

  return (
    <section
      aria-labelledby="roadmap-heading"
      className="fl-section fl-section--surface"
      id="adaptive-roadmap"
    >
      <div className="fl-container fl-stack-lg">
        <div className="fl-section-head">
          <span className="fl-kicker">{t("adaptiveRoadmap.kicker")}</span>
          <h2 className="fl-h2" id="roadmap-heading">
            {t("adaptiveRoadmap.heading")}
          </h2>
        </div>

        <div className="fl-week-grid">
          {USER_GROUP_PLAN_KEYS.map((key) => (
            <article className="fl-feature-card" key={key}>
              <h3 className="fl-week-title">{t(`adaptiveRoadmap.plans.${key}.group`)}</h3>
              <span className="fl-snapshot-label">{t(`adaptiveRoadmap.plans.${key}.workout`)}</span>
              <span className="fl-mono text-xs font-bold text-[var(--color-action)]">
                {t(`adaptiveRoadmap.plans.${key}.nutrition`)}
              </span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
