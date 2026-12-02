"use client";

import { useTranslations } from "next-intl";

import { TripleLane } from "@/shared/ui/triple-lane";

export function AdhocHero() {
  const t = useTranslations("live");

  return (
    <section className="workout-prep-hero">
      <TripleLane active="move" morph />
      <p className="utility-label">{t("adhoc.hero.eyebrow")}</p>
      <h1>{t("adhoc.hero.title")}</h1>
      <p>{t("adhoc.hero.subtitle")}</p>
    </section>
  );
}
