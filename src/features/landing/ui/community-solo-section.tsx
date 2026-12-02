"use client";

import { useTranslations } from "next-intl";

import type { FeedItemVM } from "@/features/social/model/social.types";
import { FeedCard } from "@/features/social/ui/feed-card";
import { DuelVersusHud } from "@/features/solo-match/ui/duel-versus-hud";

export function CommunitySoloSection() {
  const t = useTranslations("landing");

  const demoFeedItem: FeedItemVM = {
    id: "demo-post-1",
    userId: "demo-user-linh",
    authorName: "Linh T.",
    authorAvatarUrl: "",
    itemType: "WORKOUT_ACTIVITY",
    caption: t("communitySolo.demoFeed.caption"),
    reactionCount: 24,
    commentCount: 6,
    userReaction: "",
    createdAt: "2026-11-14T13:00:00.000Z",
    workoutData: {
      sessionId: "demo-session-1",
      workoutTitle: t("communitySolo.demoFeed.workoutTitle"),
      durationSeconds: 2100,
      totalVolumeKg: 4250,
      exerciseCount: 4,
      totalSets: 12,
    },
  };

  return (
    <section
      aria-labelledby="community-solo-heading"
      className="fl-section fl-section--surface"
      id="community-solo"
    >
      <div className="fl-container fl-stack-lg">
        <div className="fl-section-head">
          <span className="fl-kicker">{t("communitySolo.kicker")}</span>
          <h2 className="fl-h2" id="community-solo-heading">
            {t("communitySolo.heading")}
          </h2>
        </div>

        <div className="fl-dual-grid">
          <div className="fl-feature-card">
            <span className="fl-kicker">{t("communitySolo.soloCardKicker")}</span>
            <DuelVersusHud
              challengeType="REPS"
              connectionPhase="LIVE"
              myDisplayName={t("communitySolo.youLabel")}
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
            <span className="fl-kicker">{t("communitySolo.communityCardKicker")}</span>
            <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-white">
              <FeedCard item={demoFeedItem} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
