"use client";

import {
  AlertCircle,
  ArrowLeft,
  Check,
  Minus,
  Share2,
  TrendingDown,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { preload } from "react-dom";

import { SHARE_COIN_REWARD } from "@/features/gamification/model/share-reward";
import type { SessionReport } from "@/features/workout/model/live-session.types";
import { reportStorageKey } from "@/features/workout/model/live-session.types";
import { ShareWorkoutModal } from "@/features/workout/ui/live/share-workout-modal";
import { WorkoutMascot } from "@/features/workout/ui/live/workout-mascot";
import { workoutSprites } from "@/shared/mascots/sprites";
import { Button, buttonVariants } from "@/shared/ui/button";
import { PageTransition } from "@/shared/ui/page-transition";
import { toast } from "@/shared/ui/toast";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

import styles from "./workout-mascot.module.css";

let lastRawReport: string | null = null;
let cachedReport: SessionReport | null = null;
let lastSessionId: string | null = null;

function getReportSnapshot(sessionId: string): SessionReport | null {
  if (typeof window === "undefined") return null;
  try {
    const key = reportStorageKey(sessionId);
    const raw = window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key);
    if (raw === lastRawReport && sessionId === lastSessionId) {
      return cachedReport;
    }
    lastRawReport = raw;
    lastSessionId = sessionId;
    cachedReport = raw ? (JSON.parse(raw) as SessionReport) : null;
    return cachedReport;
  } catch {
    return null;
  }
}

const emptySubscribe = () => () => {};

export function WorkoutSummaryView({
  sessionId,
  shareRewardAvailable = false,
}: {
  sessionId: string;
  /** Whether sharing still earns today's FitCoins. */
  shareRewardAvailable?: boolean;
}) {
  const t = useTranslations("live.summaryUi");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const tShare = useTranslations("live.shareUi");
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [isShared, setIsShared] = useState(false);

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const report = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener("storage", onStoreChange);
      return () => window.removeEventListener("storage", onStoreChange);
    },
    () => getReportSnapshot(sessionId),
    () => null,
  );

  if (!isClient) {
    return (
      <PageTransition className="min-h-screen bg-white sm:bg-canvas px-0 sm:px-4 pt-4 sm:pt-6 pb-12">
        <div className="w-full max-w-[640px] mx-auto bg-white overflow-hidden shadow-none rounded-none border-0 sm:rounded-[24px] sm:border sm:border-neutral-300 p-6 sm:p-8">
          <main className="summary-main !w-full !max-w-none !m-0 !p-0">
            <div className="completion-mark bg-[var(--color-surface-subtle)] animate-pulse" />
            <p className="utility-label">{t("loading")}</p>
          </main>
        </div>
      </PageTransition>
    );
  }

  if (!report) {
    return (
      <PageTransition className="min-h-screen bg-white sm:bg-canvas px-0 sm:px-4 pt-4 sm:pt-6 pb-12">
        <div className="w-full max-w-[640px] mx-auto bg-white overflow-hidden shadow-none rounded-none border-0 sm:rounded-[24px] sm:border sm:border-neutral-300 p-6 sm:p-8">
          <main className="summary-main !w-full !max-w-none !m-0 !p-0">
            <div className="completion-mark bg-[var(--color-surface-subtle)] text-[var(--color-danger)]">
              <AlertCircle aria-hidden="true" size={30} />
            </div>

            <h1>{t("unavailableTitle")}</h1>
            <p className="text-sm text-[var(--color-text-muted)] mb-6">
              {t("unavailableDescription")}
            </p>

            <div className="summary-actions">
              <Link className={buttonVariants({ size: "large", variant: "primary" })} href="/home">
                {t("returnHome")}
              </Link>
            </div>
          </main>
        </div>
      </PageTransition>
    );
  }

  const formattedVolume = format.number(report.totalVolumeKg);
  const comparison = volumeComparison(report.totalVolumeKg, report.recentAvgVolumeKg);
  const shareLabel = isShared ? "Shared to Community" : "Share to Community";

  preload(workoutSprites.reward, { as: "image", fetchPriority: "low" });

  return (
    <PageTransition className="min-h-screen bg-white sm:bg-canvas px-0 sm:px-4 pt-4 sm:pt-6 pb-12">
      <div className="w-full max-w-[640px] mx-auto bg-white overflow-hidden shadow-none rounded-none border-0 sm:rounded-[24px] sm:border sm:border-neutral-300 p-6 sm:p-8">
        <main className="summary-main !w-full !max-w-none !m-0 !p-0">
          <Link aria-label={t("backToHome")} className="summary-back" href="/home">
            <ArrowLeft aria-hidden="true" size={20} />
          </Link>

          <div className={styles.summaryHero}>
            <div>
              <span className={styles.summaryCheck}>
                <Check aria-hidden="true" size={16} />
              </span>
              <h1>{t("title")}</h1>
            </div>
            <WorkoutMascot moment="complete" />
          </div>

          <dl className="summary-stats summary-stats--pair" style={{ marginBottom: "20px" }}>
            <div>
              <dt>{t("timeLabel")}</dt>
              <dd className="data-value">{report.durationMin} min</dd>
            </div>
            <div>
              <dt>{t("volumeLabel")}</dt>
              <dd className="data-value">
                {report.totalVolumeKg > 0 ? `${formattedVolume} kg` : "Bodyweight"}
              </dd>
            </div>
            <div>
              <dt>{t("completedSetsLabel")}</dt>
              <dd className="data-value">{`${report.totalSets} sets`}</dd>
            </div>
            <div>
              <dt>{t("rpeLabel")}</dt>
              <dd className="data-value">
                {report.averageRpe != null && report.averageRpe > 0
                  ? `${format.number(report.averageRpe, { maximumFractionDigits: 1 })}/10`
                  : "—"}
              </dd>
            </div>
          </dl>

          {comparison ? (
            <section className="summary-compare" data-direction={comparison.direction}>
              {comparison.direction === "up" ? (
                <TrendingUp aria-hidden="true" size={20} />
              ) : comparison.direction === "down" ? (
                <TrendingDown aria-hidden="true" size={20} />
              ) : (
                <Minus aria-hidden="true" size={20} />
              )}
              <p>{comparison.text}</p>
            </section>
          ) : null}

          {report.personalRecords.length > 0 ? (
            <section className="summary-highlight">
              <Trophy aria-hidden="true" size={23} />
              <div>
                <h2>{report.personalRecords.length === 1 ? "New record" : "New records"}</h2>
                <p>
                  {report.personalRecords
                    .map((pr) => `${pr.name} — ${pr.oneRepMaxKg} kg`)
                    .join(", ")}
                </p>
              </div>
            </section>
          ) : null}

          <div className={styles.summaryButtons}>
            <Link
              className={buttonVariants({ size: "large", variant: "primary" })}
              href={`/workouts/live/${encodeURIComponent(sessionId)}/rewards`}
              transitionTypes={NAV_FORWARD}
            >
              {tCommon("done")}
            </Link>
            <Button
              aria-label={shareLabel}
              disabled={isShared}
              onClick={() => setShareModalOpen(true)}
              size="icon"
              title={shareLabel}
              type="button"
              variant="secondary"
            >
              {isShared ? (
                <Check aria-hidden="true" size={20} />
              ) : (
                <Share2 aria-hidden="true" size={20} />
              )}
            </Button>
          </div>

          <ShareWorkoutModal
            isOpen={shareModalOpen}
            onClose={() => setShareModalOpen(false)}
            report={report}
            rewardAvailable={shareRewardAvailable}
            onSuccess={(visibility) => {
              setIsShared(true);
              if (visibility === "PRIVATE") {
                toast.success(tShare("privateShared"));
                return;
              }
              toast.success(
                shareRewardAvailable
                  ? `Shared to Community · +${SHARE_COIN_REWARD} FitCoins`
                  : "Shared to Community",
              );
            }}
          />
        </main>
      </div>
    </PageTransition>
  );
}

function volumeComparison(
  volumeKg: number,
  recentAvgKg: number,
): { direction: "up" | "down" | "level"; text: string } | null {
  if (recentAvgKg <= 0 || volumeKg <= 0) {
    return null;
  }

  const deltaPct = Math.round((volumeKg / recentAvgKg - 1) * 100);

  if (Math.abs(deltaPct) <= 5) {
    return { direction: "level", text: "Right in line with your recent average." };
  }
  if (deltaPct > 0) {
    return { direction: "up", text: `${deltaPct}% more volume than your recent average.` };
  }
  return {
    direction: "down",
    text: `${Math.abs(deltaPct)}% less volume than your recent average.`,
  };
}
