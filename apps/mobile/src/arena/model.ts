import type { SoloMatchView } from "@fitai/contracts/contracts/core/solo_match/v1/message/match_message_pb";

export function ownedMatch(match: SoloMatchView | undefined, userId: string | undefined) {
  if (
    !match?.matchId ||
    !userId ||
    !match.participants.some((participant) => participant.user?.userId === userId)
  )
    throw new Error("This match could not be confirmed for your account.");
  return match;
}
export function ongoingMatch(match: SoloMatchView) {
  return ["PENDING_READY", "IN_PROGRESS"].includes(match.status);
}

export function matchResult(match: SoloMatchView, userId: string | undefined) {
  const me = match.participants.find((participant) => participant.user?.userId === userId);
  const opponent = match.participants.find(
    (participant) => participant.user && participant.user.userId !== userId,
  );
  const myScore = Math.max(0, me?.scoreValue || 0);
  const otherScore = Math.max(0, opponent?.scoreValue || 0);
  const achieved = myScore + otherScore;
  const myShare = achieved > 0 ? Math.round((myScore / achieved) * 100) : 0;
  const won = !!userId && (match.winnerId === userId || me?.result === "WIN");
  const title =
    match.status === "CANCELLED"
      ? "Match cancelled"
      : match.isDraw || me?.result === "DRAW"
        ? "Draw"
        : won
          ? "Victory!"
          : me?.result === "FORFEITED" || match.status === "FORFEITED"
            ? "Match forfeited"
            : "Match complete";
  return {
    title,
    players: [
      { name: me?.user?.displayName || "You", score: myScore, percent: myShare },
      {
        name: opponent?.user?.displayName || "Opponent",
        score: otherScore,
        percent: achieved > 0 ? 100 - myShare : 0,
      },
    ],
    unit: match.challengeType === "DURATION" ? "seconds" : "reps",
  };
}
export function inviteCode(input: string) {
  const code = input.trim().toUpperCase();
  if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/.test(code))
    throw new Error("Enter a valid invite code.");
  return code;
}

export function shareInviteUrl(input: string, webOrigin: string | undefined) {
  const code = inviteCode(input);
  if (!webOrigin) return;
  try {
    const url = new URL(webOrigin);
    if (url.protocol === "https:" && !url.username && !url.password)
      return new URL(`/challenge/invite/${code}`, url.origin).href;
  } catch {
    return;
  }
}

export function pendingInviteCode(input: string | null, assetOrigin: string | undefined) {
  if (!input) return;
  try {
    const url = new URL(input);
    if (url.search || url.hash || url.username || url.password) return;
    if (["fitai:", "fitai-preview:", "fitai-development:", "fitai-e2e:"].includes(url.protocol)) {
      const path = url.hostname + url.pathname;
      const match = /^invite\/([ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8})$/i.exec(path);
      return match ? inviteCode(match[1]!) : undefined;
    }
    if (url.protocol === "https:" && assetOrigin && url.origin === new URL(assetOrigin).origin) {
      const match = /^\/challenge\/invite\/([ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8})$/i.exec(
        url.pathname,
      );
      return match ? inviteCode(match[1]!) : undefined;
    }
  } catch {
    return;
  }
}
