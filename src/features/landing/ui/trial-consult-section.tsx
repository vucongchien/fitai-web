"use client";

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { type ReactNode, useState } from "react";

import type { LandingViewer } from "@/features/landing/model/landing-viewer";
import { cn } from "@/shared/lib/cn";
import { FitAiMascotSvg } from "@/shared/ui/fitai-mascot-svg";

const GOAL_KEYS = ["lose_fat", "build_muscle", "get_stronger"] as const;

type GoalKey = (typeof GOAL_KEYS)[number];

export function TrialConsultActions({ viewer }: { viewer: LandingViewer }) {
  const t = useTranslations("landing.trialConsult");

  return (
    <div className="fl-hero-actions">
      <Link className="fl-btn fl-btn-primary fl-duo-btn" href={viewer ? "/home" : "/login"}>
        {viewer ? t("ctaGoToday") : t("ctaStart")} <ArrowRight size={16} aria-hidden="true" />
      </Link>
      <Link
        className="fl-btn fl-btn-secondary fl-duo-btn"
        href={viewer ? "/roadmap" : "/home"}
        prefetch={viewer ? null : false}
      >
        {viewer ? t("ctaOpenRoadmap") : t("ctaPreview")}
      </Link>
    </div>
  );
}

export function TrialConsultSection({
  viewer = null,
  actions,
}: {
  viewer?: LandingViewer;
  actions?: ReactNode;
}) {
  const t = useTranslations("landing.trialConsult");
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
                {t("heading")}
              </h1>
              <div className="fl-speech-bubble" aria-live="polite">
                {t(`goals.${goal}.mascotLine`)}
              </div>
            </div>
          </div>

          <div className="grid gap-3">
            <div className="fl-seg-group" role="group" aria-label={t("goalGroupAriaLabel")}>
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
                  {t(`goals.${key}.label`)}
                </button>
              ))}
            </div>

            {actions ?? <TrialConsultActions viewer={viewer} />}
          </div>
        </div>
      </div>
    </section>
  );
}
