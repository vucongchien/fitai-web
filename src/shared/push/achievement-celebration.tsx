"use client";

import { ArrowUpRight, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";

import { notificationMascots } from "@/shared/mascots/notifications";

import styles from "./achievement-celebration.module.css";

export interface AchievementNotice {
  id: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

interface AchievementCelebrationProps {
  notice: AchievementNotice;
  onDismiss: () => void;
  onView: () => void;
}

export function AchievementCelebration({ notice, onDismiss, onView }: AchievementCelebrationProps) {
  const t = useTranslations("common.achievementCelebration");
  const badgeName = notice.data?.badgeName?.trim();

  return (
    <div className={styles.frame}>
      <aside aria-label={notice.title} className={styles.panel}>
        <button
          aria-label={t("dismiss")}
          className={styles.dismiss}
          onClick={onDismiss}
          type="button"
        >
          <X aria-hidden="true" size={20} />
        </button>
        <div aria-hidden="true" className={styles.artwork}>
          <span className={styles.ring} />
          <span className={styles.spark} />
          <span className={styles.spark} />
          <span className={styles.spark} />
          <span className={styles.spark} />
          <Image
            alt=""
            className={`${styles.mascot} pointer-events-none select-none`}
            draggable={false}
            fetchPriority="high"
            height={176}
            loading="eager"
            src={notificationMascots.achievement}
            unoptimized
            width={176}
          />
        </div>
        <div className={styles.copy}>
          <h2>{badgeName || notice.title}</h2>
          <p>{badgeName ? notice.title : notice.body}</p>
        </div>
        <button className={styles.view} onClick={onView} type="button">
          {t("view")}
          <ArrowUpRight aria-hidden="true" size={16} />
        </button>
      </aside>
    </div>
  );
}
