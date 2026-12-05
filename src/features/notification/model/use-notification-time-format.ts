"use client";

import { useLocale, useTranslations } from "next-intl";

import type { NotificationTimeFormat } from "@/features/notification/model/notification-routing";

export function useNotificationTimeFormat(): NotificationTimeFormat {
  const t = useTranslations("common.notificationTime");
  const locale = useLocale();
  return {
    locale,
    justNow: t("justNow"),
    yesterday: t("yesterday"),
    minutesAgo: (count) => t("minutesAgo", { count }),
    hoursAgo: (count) => t("hoursAgo", { count }),
    daysAgo: (count) => t("daysAgo", { count }),
  };
}
