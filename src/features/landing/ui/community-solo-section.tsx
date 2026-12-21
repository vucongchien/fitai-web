"use client";

import { useTranslations } from "next-intl";

import type { FeedItemVM } from "@/features/social/model/social.types";
import { FeedCard } from "@/features/social/ui/feed-card";
import { DuelVersusHud } from "@/features/solo-match/ui/duel-versus-hud";

const DEMO_WORKOUT = {
  sessionId: "demo-session-1",
  durationSeconds: 2100,
  totalVolumeKg: 4250,
  exerciseCount: 4,
  totalSets: 12,
} as const;

const DEMO_POST = {
  id: "demo-post-1",
  userId: "demo-user-linh",
  authorName: "Linh T.",
  authorAvatarUrl: "",
  itemType: "WORKOUT_ACTIVITY",
  reactionCount: 24,
  commentCount: 6,
  userReaction: "",
  createdAt: "2026-11-14T13:00:00.000Z",
} as const;

export function CommunitySoloSection() {
  const t = useTranslations("landing.communitySolo");
  const feedItem: FeedItemVM = {
    ...DEMO_POST,
    caption: t("demoFeed.caption"),
    mediaUrls: [],
    workoutData: { ...DEMO_WORKOUT, workoutTitle: t("demoFeed.workoutTitle") },
  };

  return (
    <section
      aria-labelledby="community-solo-heading"
      className="fl-section fl-section--surface"
      id="community-solo"
    >
      <div className="fl-container fl-stack-lg">
        <div className="fl-section-head">
          <span className="fl-kicker">{t("kicker")}</span>
          <h2 className="fl-h2" id="community-solo-heading">
            {t("heading")}
          </h2>
        </div>

        <div className="fl-dual-grid">
          <div className="fl-feature-card">
            <span className="fl-kicker">{t("soloCardKicker")}</span>
            <DuelVersusHud
              challengeType="REPS"
              connectionPhase="LIVE"
              myDisplayName={t("youLabel")}
              myStatus="ACTIVE"
              myValue={18}
              myXp={1280}
              opponentDisplayName="Minh K."
              opponentStatus="ACTIVE"
              opponentValue={15}
              opponentXp={1190}
            />
          </div>

          <div className="fl-feature-card">
            <span className="fl-kicker">{t("communityCardKicker")}</span>
            <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-white">
              <FeedCard item={feedItem} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
