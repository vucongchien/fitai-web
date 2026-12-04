"use client";

import { ConnectError, Code } from "@connectrpc/connect";
import { ArrowLeft, Camera, Copy, Swords } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";

import { acceptSoloInvite } from "@/features/solo-match/api/solo-match-client";
import { formatSecondsClock } from "@/features/solo-match/domain/match-state";
import { preloadDuelModel } from "@/features/solo-match/model/preload-duel-inference";
import { useDuelCameraGate } from "@/features/solo-match/model/use-duel-camera-gate";
import { useInviteSeconds } from "@/features/solo-match/model/use-invite-lobby";
import { copyInviteLink } from "@/features/solo-match/ui/copy-invite-link";
import { DuelHeroAnimation } from "@/features/solo-match/ui/duel-hero-animation";
import { invitePath } from "@/shared/auth/solo-invite-redirect";
import { BrandMark } from "@/shared/ui/brand-mark";
import { Button, buttonVariants } from "@/shared/ui/button";

interface InviteReceiverViewProps {
  code: string;
  userId?: string;
  embedded: boolean;
  invite: { name: string; avatarUrl: string; remainingSeconds: number } | null;
}

type AcceptErrorCode = "expired" | "ownInvite" | "busy" | "unconfirmed";

function acceptError(error: unknown): AcceptErrorCode {
  switch (ConnectError.from(error).code) {
    case Code.NotFound:
      return "expired";
    case Code.InvalidArgument:
      return "ownInvite";
    case Code.FailedPrecondition:
      return "busy";
    default:
      return "unconfirmed";
  }
}

export function InviteReceiverView({ code, userId, embedded, invite }: InviteReceiverViewProps) {
  const t = useTranslations("challenge");
  const tErrors = useTranslations("common.errors");
  const router = useRouter();
  const camera = useDuelCameraGate();
  const inFlight = useRef(false);
  const [working, setWorking] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [error, setError] = useState<AcceptErrorCode | null>(null);
  const [copied, setCopied] = useState(false);
  const [manualCopyUrl, setManualCopyUrl] = useState("");
  const [confirmedIntent, setConfirmedIntent] = useState(false);
  const [deadline] = useState(() => Date.now() + (invite?.remainingSeconds ?? 0) * 1000);
  const seconds = useInviteSeconds(deadline, invite?.remainingSeconds ?? 0);
  const storageKey = `fitai:solo-invite-accept:v1:${userId}:${code}`;
  const savedIntent = useSyncExternalStore(
    noopSubscribe,
    () => {
      if (!userId) return false;
      try {
        return sessionStorage.getItem(storageKey) === "1";
      } catch {
        return false;
      }
    },
    () => false,
  );
  const canRetry = Boolean(userId && (confirmedIntent || savedIntent));
  const isOpen = invite !== null && seconds > 0;
  const destination = invitePath(code);
  const login = `/login?redirect=${encodeURIComponent(destination)}`;

  const inviterName = invite ? invite.name || t("matched.challenger") : "";
  const acceptErrorText = error ? t(`invite.acceptErrors.${error}`) : "";
  const alertText = camera.cameraIssue ? t(`cameraErrors.${camera.cameraIssue}`) : acceptErrorText;

  async function handleAccept() {
    if (inFlight.current) return;
    inFlight.current = true;
    setWorking(true);
    setError(null);
    try {
      if (!(await camera.ensureReady())) return;
      setConfirmedIntent(true);
      try {
        sessionStorage.setItem(storageKey, "1");
      } catch {
        // The retry remains available in the current view.
      }
      const match = await acceptSoloInvite(code);
      if (match.exerciseId) void preloadDuelModel(match.exerciseId).catch(() => undefined);
      clearAcceptIntent();
      router.push(`/challenge/${match.matchId}`);
    } catch (error) {
      if (ConnectError.from(error).code === Code.Unauthenticated) {
        router.push(login);
        return;
      }
      if (ConnectError.from(error).code === Code.NotFound) clearAcceptIntent();
      setError(acceptError(error));
    } finally {
      inFlight.current = false;
      setWorking(false);
    }
  }

  function clearAcceptIntent() {
    setConfirmedIntent(false);
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      // The current invitation state remains available.
    }
  }

  async function copyLink() {
    const url = new URL(destination, window.location.origin).href;
    const copied = await copyInviteLink(url);
    setCopied(copied);
    setManualCopyUrl(copied ? "" : url);
  }

  return (
    <main className="mx-auto max-w-xl px-5 pb-16 pt-5 sm:px-8 sm:pt-10">
      <header className="flex items-center justify-between gap-4 border-b border-[var(--color-border)] pb-4">
        <BrandMark href={userId ? "/challenge" : "/"} />
        {userId ? (
          <Link
            href="/challenge"
            className="inline-flex min-h-12 items-center gap-1.5 text-sm font-semibold"
          >
            <ArrowLeft aria-hidden="true" size={16} /> {t("lobby.title")}
          </Link>
        ) : null}
      </header>
      <section className="space-y-5 pt-7" aria-labelledby="invite-heading">
        {invite ? (
          <>
            <div className="flex items-center gap-3">
              {invite.avatarUrl && !avatarError ? (
                <Image
                  unoptimized
                  alt=""
                  src={invite.avatarUrl}
                  width={48}
                  height={48}
                  className="size-12 rounded-full object-cover"
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[var(--color-action-soft)] font-bold text-[var(--color-action)]"
                >
                  {inviterName.slice(0, 2).toUpperCase()}
                </span>
              )}
              <p className="min-w-0 break-words font-semibold">
                {t("invite.invitedYou", { name: inviterName })}
              </p>
            </div>
            <h1 id="invite-heading" className="text-4xl font-bold tracking-tight">
              {t("invite.heading")}
            </h1>
            <DuelHeroAnimation />
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--color-text-muted)]">
              <span className="inline-flex items-center gap-2">
                <Camera aria-hidden="true" size={18} /> {t("invite.cameraRequired")}
              </span>
              {isOpen ? (
                <span className="font-semibold tabular-nums">
                  {t("invite.timeLeft", { time: formatSecondsClock(seconds) })}
                </span>
              ) : null}
            </div>
          </>
        ) : (
          <h1 id="invite-heading" className="text-3xl font-bold tracking-tight">
            {t("invite.closedTitle")}
          </h1>
        )}

        {embedded ? (
          <div className="space-y-3 border-t border-[var(--color-border)] pt-4">
            <p>{t("invite.openInBrowser")}</p>
            <Button
              size="large"
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={copyLink}
            >
              <Copy aria-hidden="true" size={17} />{" "}
              {copied ? t("invite.linkCopied") : t("invite.copyLink")}
            </Button>
            {manualCopyUrl ? (
              <div className="space-y-2">
                <label className="block space-y-2">
                  <span className="block text-sm font-semibold">{t("invite.linkLabel")}</span>
                  <input
                    readOnly
                    value={manualCopyUrl}
                    onFocus={(event) => event.currentTarget.select()}
                    className="min-h-12 w-full min-w-0 rounded-[10px] border border-[var(--color-border)] px-3 text-base"
                  />
                </label>
                <p className="text-sm text-[var(--color-text-muted)]" role="status">
                  {t("invite.holdToCopy")}
                </p>
              </div>
            ) : null}
          </div>
        ) : isOpen || canRetry ? (
          userId ? (
            <Button
              size="large"
              className="w-full"
              loading={working || camera.pending}
              onClick={handleAccept}
            >
              <Swords aria-hidden="true" size={19} />{" "}
              {alertText ? tErrors("tryAgain") : isOpen ? t("invite.accept") : t("invite.recover")}
            </Button>
          ) : (
            <Link className={buttonVariants({ size: "large", className: "w-full" })} href={login}>
              {t("invite.signInToAccept")}
            </Link>
          )
        ) : (
          <p className="text-[var(--color-text-muted)]">{t("invite.expired")}</p>
        )}
        {alertText ? (
          <p role="alert" className="text-sm">
            {alertText}
          </p>
        ) : null}
      </section>
    </main>
  );
}

function noopSubscribe() {
  return () => {};
}
