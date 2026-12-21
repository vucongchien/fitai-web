"use client";

import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { getNotificationSettingsAction } from "@/features/notification/server/notification-actions";
import { isPushOfferSnoozed, snoozePushOffer } from "@/features/workout/model/push-offer-snooze";
import { usePushRegistration } from "@/shared/push/use-push-registration";
import { Button } from "@/shared/ui/button";

import styles from "./workout-completion-rewards.module.css";

/** Explains push before the browser dialog, which can only be refused once. */
export function WorkoutPushOffer() {
  const t = useTranslations("live.rewardsUi");
  const { enable, status } = usePushRegistration();
  const [phase, setPhase] = useState<"offer" | "answered" | "closed">("offer");
  const canOffer = phase === "offer" && status === "idle" && !isPushOfferSnoozed();
  const { data: settings } = useQuery({
    queryKey: ["push-offer-settings"],
    queryFn: () => getNotificationSettingsAction(),
    enabled: canOffer,
    retry: false,
  });

  const close = () => {
    snoozePushOffer();
    setPhase("closed");
  };

  const accept = async () => {
    setPhase("answered");
    if ((await enable()) === "idle") {
      close();
    }
  };

  if (phase === "closed" || (phase === "offer" && !(canOffer && settings?.enablePush))) {
    return null;
  }

  if (status === "granted" || status === "denied") {
    return (
      <p className={styles.pushOffer} role="status">
        {t(`pushOffer.${status}`)}
      </p>
    );
  }

  return (
    <section aria-labelledby="push-offer-title" className={styles.pushOffer}>
      <h2 id="push-offer-title">
        <Bell aria-hidden="true" size={20} /> {t("pushOffer.title")}
      </h2>
      <p role={status === "failed" ? "alert" : undefined}>
        {status === "failed" ? t("pushOffer.failed") : t("pushOffer.body")}
      </p>
      <div className={styles.pushOfferActions}>
        <Button
          loading={status === "asking"}
          onClick={() => void accept()}
          type="button"
          variant="secondary"
        >
          {t("pushOffer.enable")}
        </Button>
        <Button disabled={status === "asking"} onClick={close} type="button" variant="quiet">
          {t("pushOffer.later")}
        </Button>
      </div>
    </section>
  );
}
