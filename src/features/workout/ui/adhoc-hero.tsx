"use client";

import { useTranslations } from "next-intl";

import { TripleLane } from "@/shared/ui/triple-lane";

export function AdhocHero() {
  const t = useTranslations("live.adhocUi");
  return (
    <section className="workout-prep-hero">
      <TripleLane active="move" morph />
      <p className="utility-label">{t("heroKicker")}</p>
      <h1>{t("heroTitle")}</h1>
      <p>{t("heroBody")}</p>
    </section>
  );
}
