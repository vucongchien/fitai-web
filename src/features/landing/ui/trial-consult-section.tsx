"use client";

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import { FitAiMascotSvg } from "@/shared/ui/fitai-mascot-svg";

type GoalKey = "lose_fat" | "build_muscle" | "get_stronger";

const GOAL_KEYS: readonly GoalKey[] = ["lose_fat", "build_muscle", "get_stronger"];

export function TrialConsultSection() {
  const t = useTranslations("landing");
  const [goal, setGoal] = useState<GoalKey>("build_muscle");

  return (
    <section
      aria-labelledby="trial-consult-heading"
      className="fl-section fl-section--surface"
      id="trial-consult"
    >
      <div className="fl-container fl-stack-lg">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <FitAiMascotSvg className="h-28 w-28" />
            <div className="space-y-2 max-w-xl">
              <h1 className="fl-h2" id="trial-consult-heading">
                {t("trialConsult.heading")}
              </h1>
              <div className="fl-speech-bubble" aria-live="polite">
                {t(`trialConsult.goals.${goal}.mascotLine`)}
              </div>
            </div>
          </div>

          <div className="grid gap-3">
            <div
              className="fl-seg-group"
              role="group"
              aria-label={t("trialConsult.goalGroupAriaLabel")}
            >
              {GOAL_KEYS.map((key) => (
                <button
                  aria-pressed={goal === key}
                  className={cn(
                    "fl-seg-btn fl-duo-btn min-h-11",
                    goal === key && "fl-seg-btn--active",
                  )}
                  key={key}
                  onClick={() => setGoal(key)}
                  type="button"
                >
                  {t(`trialConsult.goals.${key}.label`)}
                </button>
              ))}
            </div>

            <div className="fl-hero-actions sm:flex-nowrap">
              <Link
                className="fl-btn fl-btn-primary fl-duo-btn flex-1 whitespace-nowrap"
                href="/login"
              >
                {t("trialConsult.ctaStart")} <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                className="fl-btn fl-btn-secondary fl-duo-btn flex-1 whitespace-nowrap"
                href="/home"
              >
                {t("trialConsult.ctaPreview")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
