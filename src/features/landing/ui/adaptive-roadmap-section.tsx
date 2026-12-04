import { getTranslations } from "next-intl/server";

const USER_GROUP_PLANS = ["beginners", "fatLoss", "muscleGain", "busy"] as const;

export async function AdaptiveRoadmapSection() {
  const t = await getTranslations("landing.adaptiveRoadmap");
  return (
    <section
      aria-labelledby="roadmap-heading"
      className="fl-section fl-section--surface"
      id="adaptive-roadmap"
    >
      <div className="fl-container fl-stack-lg">
        <div className="fl-section-head">
          <span className="fl-kicker">{t("kicker")}</span>
          <h2 className="fl-h2" id="roadmap-heading">
            {t("heading")}
          </h2>
        </div>

        <div className="fl-week-grid">
          {USER_GROUP_PLANS.map((plan) => (
            <article className="fl-feature-card" key={plan}>
              <h3 className="fl-week-title">{t(`plans.${plan}.group`)}</h3>
              <span className="fl-snapshot-label">{t(`plans.${plan}.workout`)}</span>
              <span className="fl-mono text-xs font-bold text-[var(--color-action)]">
                {t(`plans.${plan}.nutrition`)}
              </span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
