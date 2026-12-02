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
export function inviteCode(input: string) {
  const code = input.trim().toUpperCase();
  if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/.test(code))
    throw new Error("Enter a valid invite code.");
  return code;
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
