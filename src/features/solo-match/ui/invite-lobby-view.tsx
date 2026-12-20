"use client";

import { Code, ConnectError } from "@connectrpc/connect";
import { Copy, Link2, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

import { cancelSoloInvite, createSoloInvite } from "@/features/solo-match/api/solo-match-client";
import { formatSecondsClock } from "@/features/solo-match/domain/match-state";
import { leaveSoloMatch } from "@/features/solo-match/model/leave-match";
import { useDuelCameraGate } from "@/features/solo-match/model/use-duel-camera-gate";
import {
  describeClosedInvite,
  receivedInviteDeadline,
  useInviteLobby,
  useInviteSeconds,
} from "@/features/solo-match/model/use-invite-lobby";
import { ChallengeMatchedCard } from "@/features/solo-match/ui/challenge-matched-card";
import { ChallengeResultLink } from "@/features/solo-match/ui/challenge-result-link";
import { copyInviteLink } from "@/features/solo-match/ui/copy-invite-link";
import { InviteCommunityShare } from "@/features/solo-match/ui/invite-community-share";
import { InviteNotificationStatus } from "@/shared/api/gen/contracts/core/solo_match/v1/message/invite_message_pb";
import type { UserSocialSummary } from "@/shared/api/gen/contracts/supporting/social/v1/message/social_messages_pb";
import { invitePath } from "@/shared/auth/solo-invite-redirect";
import { Button, buttonVariants } from "@/shared/ui/button";
import { SelectField } from "@/shared/ui/compact-select";

interface InviteLobbyViewProps {
  userId: string;
  following: Array<Pick<UserSocialSummary, "userId" | "fullName">>;
}

export function InviteLobbyView({ userId, following }: InviteLobbyViewProps) {
  const t = useTranslations("challenge.inviteLobby");
  const { code, state, watchCode, retry, reset, mount } = useInviteLobby(userId);
  const { cameraError, ensureReady, pending } = useDuelCameraGate();
  const actionLock = useRef(false);
  const linkInput = useRef<HTMLInputElement>(null);
  const [working, setWorking] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const inviteeId = useId();
  const [invitee, setInvitee] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [retryInvitee, setRetryInvitee] = useState("");
  const remaining = useInviteSeconds(state?.phase === "waiting" ? state.deadlineMs : 0);
  const match = state?.phase === "matched" ? state.match : null;
  const matchDeadlineMs = state?.phase === "matched" ? state.readyDeadlineMs : 0;
  const matchSeconds = useInviteSeconds(matchDeadlineMs);
  const open = state?.phase === "waiting" || state?.phase === "reconnecting";
  const path = code ? invitePath(code) : "";
  const inviteUrl = () => new URL(path, window.location.origin).href;

  async function createLink({
    force,
    recipient = invitee,
    checkCamera = true,
  }: {
    force: boolean;
    recipient?: string;
    checkCamera?: boolean;
  }) {
    if (actionLock.current) return;
    actionLock.current = true;
    setWorking(true);
    setError("");
    setNotice("");
    try {
      if (checkCamera && !(await ensureReady())) return;
      const result = await createSoloInvite(recipient, force);
      watchCode(result.code, receivedInviteDeadline(result.expiresAt, result.serverTime));
      setConfirmReplace(false);
      setRetryInvitee(
        result.notificationStatus === InviteNotificationStatus.RETRYABLE_ERROR ? recipient : "",
      );
      if (result.notificationStatus === InviteNotificationStatus.QUEUED) {
        setNotice("Invitation queued for delivery.");
      } else if (result.notificationStatus === InviteNotificationStatus.RETRYABLE_ERROR) {
        setNotice("The link is ready. Delivery failed, so you can try sending it again.");
      }
    } catch (cause) {
      if (ConnectError.from(cause).code === Code.AlreadyExists) {
        setInvitee(recipient);
        setConfirmReplace(true);
        setNotice(
          recipient
            ? "Confirm the replacement to send a link to the selected recipient."
            : "Confirm the replacement to create a new link.",
        );
        return;
      }
      setError(
        "Couldn’t create an invitation. If you have a match or search in progress, return to the lobby.",
      );
    } finally {
      actionLock.current = false;
      setWorking(false);
    }
  }

  async function cancelLink() {
    if (actionLock.current) return;
    actionLock.current = true;
    setWorking(true);
    setError("");
    try {
      await cancelSoloInvite(code);
    } catch {
      setError("Couldn’t cancel the invitation. Try again.");
    } finally {
      actionLock.current = false;
      setWorking(false);
    }
  }

  async function leaveMatch(matchId: string) {
    const message = await leaveSoloMatch(matchId);
    if (!message) {
      setConfirmReplace(false);
      setNotice("");
      reset();
    }
    return message;
  }

  async function copyLink() {
    if (await copyInviteLink(inviteUrl())) {
      setNotice("Link copied.");
      return;
    }
    setNotice("Select and copy the link below.");
    linkInput.current?.focus();
    linkInput.current?.select();
  }

  async function shareLink() {
    const share = { title: "FITAI Solo Challenge", url: inviteUrl() };
    if (
      typeof navigator.share !== "function" ||
      (navigator.canShare && !navigator.canShare(share))
    ) {
      await copyLink();
      return;
    }
    try {
      await navigator.share(share);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) await copyLink();
    }
  }

  const matchReady =
    match?.status === "IN_PROGRESS" ||
    (match?.status === "PENDING_READY" && (matchDeadlineMs === 0 || matchSeconds > 0));

  return (
    <section ref={mount} className="mx-auto max-w-2xl px-5 pb-16 pt-5 sm:px-8 sm:pt-9">
      <header className="border-b border-[var(--color-border)] pb-5">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--color-text)]">{t("title")}</h1>
        <p className="mt-2 text-[var(--color-text-muted)]">{t("subtitle")}</p>
      </header>

      {match && matchReady ? (
        <div className="mt-6">
          <ChallengeMatchedCard
            currentUserId={userId}
            match={match}
            onLeave={() => leaveMatch(match.matchId)}
            remainingReadySeconds={matchSeconds}
          />
        </div>
      ) : match ? (
        <div className="mt-6 space-y-3">
          <h2 className="text-lg font-semibold">{t("matchClosed")}</h2>
          <ChallengeResultLink
            className={buttonVariants({ variant: "secondary" })}
            currentUserId={userId}
            match={match}
          >
            {t("viewResult")}
          </ChallengeResultLink>
        </div>
      ) : state?.phase === "signed-out" ? (
        <p className="mt-6" role="status">
          {t("signInAgain")}
        </p>
      ) : (
        <div className="space-y-6 pt-6">
          {open ? (
            <section aria-labelledby="invite-link-heading" className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="invite-link-heading" className="text-xl font-semibold">
                  {t("shareTitle")}
                </h2>
                {state?.phase === "waiting" ? (
                  <span className="tabular-nums text-sm font-semibold">
                    {formatSecondsClock(remaining)} {t("remaining")}
                  </span>
                ) : (
                  <span role="status" className="text-sm">
                    {t("reconnecting")}
                  </span>
                )}
              </div>
              <input
                ref={linkInput}
                readOnly
                value={path ? inviteUrl() : ""}
                aria-label={t("linkLabel")}
                onFocus={(event) => event.currentTarget.select()}
                className="min-h-12 w-full rounded-[10px] border border-[var(--color-border)] bg-white px-3 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <Button size="large" variant="secondary" onClick={shareLink}>
                  <Share2 aria-hidden="true" size={17} /> {t("shareLink")}
                </Button>
                <Button size="large" variant="secondary" onClick={copyLink}>
                  <Copy aria-hidden="true" size={17} /> {t("copyLink")}
                </Button>
              </div>
              {state?.phase === "waiting" && remaining > 0 ? (
                <InviteCommunityShare key={code} path={path} />
              ) : null}
              <p className="text-sm text-[var(--color-text-muted)]">{t("acceptNote")}</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="quiet" onClick={() => setConfirmReplace(!confirmReplace)}>
                  {t("newLink")}
                </Button>
                <Button variant="quiet" disabled={working} onClick={cancelLink}>
                  {t("cancelInvite")}
                </Button>
                {retryInvitee ? (
                  <Button
                    variant="secondary"
                    disabled={working}
                    onClick={() =>
                      void createLink({ force: false, recipient: retryInvitee, checkCamera: false })
                    }
                  >
                    {t("retrySending")}
                  </Button>
                ) : null}
              </div>
            </section>
          ) : state?.phase === "closed" ? (
            <div role="status" className="space-y-1">
              <h2 className="text-xl font-semibold">{t("closed")}</h2>
              <p className="text-[var(--color-text-muted)]">{describeClosedInvite(state.reason)}</p>
            </div>
          ) : state?.phase === "unavailable" ? (
            <div className="space-y-2">
              <p role="status">{t("statusError")}</p>
              <Button variant="secondary" onClick={retry}>
                {t("reconnect")}
              </Button>
              <Button variant="quiet" onClick={() => setConfirmReplace(true)}>
                {t("newLink")}
              </Button>
            </div>
          ) : code ? (
            <p role="status">{t("checking")}</p>
          ) : null}

          {!code || state?.phase === "closed" || confirmReplace ? (
            <section aria-label={t("createTitle")} className="space-y-3">
              {confirmReplace ? (
                <p className="text-sm">{t("createWarning")}</p>
              ) : (
                <p className="text-sm text-[var(--color-text-muted)]">{t("createHint")}</p>
              )}
              {following.length > 0 ? (
                <div className="space-y-2">
                  <label className="block text-sm font-semibold" htmlFor={inviteeId}>
                    {t("sendInFitai")}
                  </label>
                  <SelectField
                    id={inviteeId}
                    label={t("sendInFitai")}
                    className="min-h-12 w-full rounded-[10px] border border-[var(--color-border)] bg-white px-3"
                    value={invitee}
                    onChange={setInvitee}
                    options={[
                      { value: "", label: t("chooseFriend") },
                      ...following.map((user) => ({
                        value: user.userId,
                        label: user.fullName || "FITAI athlete",
                      })),
                    ]}
                  />
                </div>
              ) : null}
              <Button
                size="large"
                className="w-full"
                loading={working || pending}
                onClick={() => void createLink({ force: confirmReplace })}
              >
                <Link2 aria-hidden="true" size={18} />
                {cameraError ? "Try again" : "Create invite link"}
              </Button>
            </section>
          ) : null}
          {notice ? (
            <p role="status" className="text-sm text-[var(--color-text-muted)]">
              {notice}
            </p>
          ) : null}
          {cameraError || error ? (
            <p role="alert" className="text-sm text-[var(--color-text)]">
              {cameraError || error}
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
