import Link from "next/link";
import type { ComponentProps } from "react";
import { preload } from "react-dom";

import { isActiveSoloMatch, resolveMatchOutcome } from "@/features/solo-match/domain/match-state";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import { notificationMascots } from "@/shared/mascots/notifications";
import { victorySprite } from "@/shared/mascots/sprites";

type ChallengeResultLinkProps = Pick<
  ComponentProps<typeof Link>,
  "children" | "className" | "transitionTypes"
> & {
  match: SoloMatchSummary;
  currentUserId: string;
};

export function ChallengeResultLink({ match, currentUserId, ...props }: ChallengeResultLinkProps) {
  function preloadResult() {
    if (isActiveSoloMatch(match) || match.status === "CANCELLED") return;
    const won = resolveMatchOutcome(match, currentUserId) === "win";
    preload(won ? victorySprite : notificationMascots.duel, { as: "image", fetchPriority: "low" });
  }

  return (
    <Link
      {...props}
      href={`/challenge/${match.matchId}/result`}
      onFocus={preloadResult}
      onPointerEnter={preloadResult}
    />
  );
}
