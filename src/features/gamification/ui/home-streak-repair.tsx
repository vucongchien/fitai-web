"use client";

import { AlertCircle, CheckCircle2, Flame } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useId, useRef, useState } from "react";

import { Button } from "@/shared/ui/button";

import type { HomeGamificationVM } from "../model/gamification.types";
import { repairStreakAction } from "../server/repair-streak";
import { HeaderGamificationChips } from "./header-gamification-chips";

import styles from "./home-streak-repair.module.css";

interface HomeStreakRepairProps {
  initialGamification: HomeGamificationVM;
  usePortal?: boolean;
}

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `repair-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function dismissStorageKey(lastActiveDate: string, missedDays: number): string {
  return `fitai:streak-repair-dismissed:${lastActiveDate}:${missedDays}`;
}

function isDismissedInSession(storageKey: string): boolean {
  try {
    return window.sessionStorage.getItem(storageKey) === "1";
  } catch {
    return false;
  }
}

export function HomeStreakRepair({ initialGamification, usePortal = true }: HomeStreakRepairProps) {
  const t = useTranslations("home.streakRepair");
  const format = useFormatter();
  const router = useRouter();
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [overrideState, setOverrideState] = useState<{
    baseKey: string;
    value: HomeGamificationVM;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<"insufficientFunds" | "genericError" | null>(null);
  const [notice, setNotice] = useState<
    { kind: "repaired"; streak: number } | { kind: "notRepairable" } | null
  >(null);

  const baseKey = `${initialGamification.streakDays}:${initialGamification.isActiveToday}:${initialGamification.coins}:${initialGamification.streakRepair?.lastActiveDate ?? ""}:${initialGamification.streakRepair?.missedDays ?? 0}`;
  const gamification =
    overrideState?.baseKey === baseKey ? overrideState.value : initialGamification;
  const { coins } = gamification;
  const offer = coins == null ? undefined : gamification.streakRepair;
  const offerSignature = offer?.canRepair ? `${offer.lastActiveDate}:${offer.missedDays}` : "";
  const idempotencyRef = useRef<{ signature: string; key: string }>({
    signature: "",
    key: "",
  });

  const attachDialogRef = useCallback(
    (node: HTMLDialogElement | null) => {
      dialogRef.current = node;
      if (!node) {
        return;
      }

      if (offerSignature && !node.open && typeof node.showModal === "function") {
        const storageKey = `fitai:streak-repair-dismissed:${offerSignature}`;
        if (!isDismissedInSession(storageKey)) {
          node.showModal();
        }
      }

      if ("closedBy" in HTMLDialogElement.prototype) {
        return;
      }

      let pressedOutside = false;
      const isOutside = (event: PointerEvent) => {
        const rect = node.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };

      const onPointerDown = (event: PointerEvent) => {
        pressedOutside = isOutside(event);
      };
      const onPointerUp = (event: PointerEvent) => {
        if (pressedOutside && isOutside(event) && node.open) {
          node.close();
        }
        pressedOutside = false;
      };

      node.addEventListener("pointerdown", onPointerDown);
      node.addEventListener("pointerup", onPointerUp);
      return () => {
        node.removeEventListener("pointerdown", onPointerDown);
        node.removeEventListener("pointerup", onPointerUp);
      };
    },
    [offerSignature],
  );

  const markDismissed = () => {
    if (!offer?.canRepair) {
      return;
    }
    try {
      window.sessionStorage.setItem(dismissStorageKey(offer.lastActiveDate, offer.missedDays), "1");
    } catch {
      // Ignore storage write errors.
    }
  };

  const openModal = () => {
    setErrorKey(null);
    setNotice(null);
    const dialog = dialogRef.current;
    if (dialog && !dialog.open && typeof dialog.showModal === "function") {
      dialog.showModal();
    }
  };

  const closeModal = () => {
    markDismissed();
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    }
  };

  const canAfford = offer && coins != null && coins >= offer.repairCost;
  const missingCoins = offer && coins != null ? Math.max(0, offer.repairCost - coins) : 0;

  const handleRepair = async () => {
    if (!offer?.canRepair || !canAfford || submitting) {
      return;
    }

    if (idempotencyRef.current.signature !== offerSignature || !idempotencyRef.current.key) {
      idempotencyRef.current = {
        signature: offerSignature,
        key: createIdempotencyKey(),
      };
    }

    setSubmitting(true);
    setErrorKey(null);

    try {
      const result = await repairStreakAction(idempotencyRef.current.key);
      if (!result.ok) {
        if (result.code === "INSUFFICIENT_FUNDS") {
          setErrorKey("insufficientFunds");
          return;
        }
        if (result.code === "NOT_REPAIRABLE") {
          setOverrideState({
            baseKey,
            value: {
              streakDays: gamification.streakDays,
              isActiveToday: gamification.isActiveToday,
              coins: gamification.coins,
              levelProgress: gamification.levelProgress,
            },
          });
          setNotice({ kind: "notRepairable" });
          dialogRef.current?.close();
          router.refresh();
          return;
        }
        setErrorKey("genericError");
        return;
      }

      idempotencyRef.current = { signature: "", key: "" };
      setOverrideState({
        baseKey,
        value: {
          streakDays: result.streakDays,
          isActiveToday: result.isActiveToday,
          coins: result.coins,
          levelProgress: gamification.levelProgress,
        },
      });
      setNotice(result.streakDays == null ? null : { kind: "repaired", streak: result.streakDays });
      if (dialogRef.current?.open) {
        dialogRef.current.close();
      }
      router.refresh();
    } catch {
      setErrorKey("genericError");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <HeaderGamificationChips
        streakDays={gamification.streakDays}
        isActiveToday={gamification.isActiveToday}
        coins={gamification.coins}
        levelProgress={gamification.levelProgress}
        usePortal={usePortal}
      />

      {notice?.kind === "repaired" ? (
        <div className="px-5 sm:px-6 pt-3">
          <div className={styles.successBanner} role="status">
            <CheckCircle2 aria-hidden="true" size={18} />
            <span>
              {t("repairedSuccess", {
                streak: format.number(notice.streak),
                nextStreak: format.number(notice.streak + 1),
              })}
            </span>
          </div>
        </div>
      ) : null}

      {notice?.kind === "notRepairable" ? (
        <div className="px-5 sm:px-6 pt-3">
          <div className={styles.noticeBanner} role="status">
            <AlertCircle aria-hidden="true" size={18} />
            <span>{t("errors.notRepairable")}</span>
          </div>
        </div>
      ) : null}

      {offer?.canRepair && coins != null ? (
        <>
          <div className="px-5 sm:px-6 pt-3">
            <section aria-label={t("bannerAria")} className={styles.banner}>
              <div className={styles.bannerContent}>
                <Flame aria-hidden="true" className={styles.bannerIcon} size={20} />
                <div>
                  <p className={styles.bannerTitle}>
                    {t("bannerTitle", {
                      streak: format.number(offer.repairableStreak),
                      missedDays: offer.missedDays,
                    })}
                  </p>
                  <p className={styles.bannerSubtitle}>
                    {canAfford
                      ? t("bannerSubtitle", { cost: format.number(offer.repairCost) })
                      : t("shortfall", { missing: format.number(missingCoins) })}
                  </p>
                </div>
              </div>
              <Button onClick={openModal} size="medium" type="button" variant="primary">
                {t("bannerCta", { cost: format.number(offer.repairCost) })}
              </Button>
            </section>
          </div>

          <dialog
            aria-labelledby={titleId}
            className={styles.dialog}
            onClose={() => {
              if (dialogRef.current) {
                dialogRef.current.returnValue = "";
              }
              markDismissed();
            }}
            ref={attachDialogRef}
            {...({ closedby: "any" } as Record<string, string>)}
          >
            <div className={styles.dialogBody}>
              <span aria-hidden="true" className={styles.iconBadge}>
                <Flame size={22} />
              </span>

              <h1 className={styles.title} id={titleId}>
                {t("modalTitle", { streak: format.number(offer.repairableStreak) })}
              </h1>

              <p className={styles.description}>
                {t("modalDescription", {
                  missedDays: offer.missedDays,
                  streak: format.number(offer.repairableStreak),
                  cost: format.number(offer.repairCost),
                })}
              </p>

              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>{t("costLabel")}</span>
                <span className={styles.summaryValue}>
                  🪙 {t("coinsAmount", { count: format.number(offer.repairCost) })}
                </span>
              </div>

              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>{t("balanceLabel")}</span>
                <span className={styles.summaryValue}>
                  🪙 {t("coinsAmount", { count: format.number(coins) })}
                </span>
              </div>

              {!canAfford ? (
                <p className={styles.shortfall}>
                  {t("shortfall", { missing: format.number(missingCoins) })}
                </p>
              ) : null}

              {errorKey ? (
                <div className={styles.errorBox} role="alert">
                  {t(`errors.${errorKey}`)}
                </div>
              ) : null}

              <div className={styles.actions}>
                <Button
                  autoFocus={canAfford}
                  disabled={!canAfford}
                  loading={submitting}
                  onClick={handleRepair}
                  size="large"
                  type="button"
                  variant="primary"
                >
                  {t("confirmCta", { cost: format.number(offer.repairCost) })}
                </Button>
                <Button
                  autoFocus={!canAfford}
                  disabled={submitting}
                  onClick={closeModal}
                  size="large"
                  type="button"
                  variant="secondary"
                >
                  {t("laterCta")}
                </Button>
              </div>
            </div>
          </dialog>
        </>
      ) : null}
    </>
  );
}
