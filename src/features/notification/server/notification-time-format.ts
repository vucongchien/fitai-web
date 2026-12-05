import "server-only";
import { getTranslations } from "next-intl/server";

import type { NotificationTimeFormat } from "@/features/notification/model/notification-routing";
import { currentLocale } from "@/shared/i18n/server";

export async function getNotificationTimeFormat(): Promise<NotificationTimeFormat> {
  const [t, locale] = await Promise.all([
    getTranslations("common.notificationTime"),
    currentLocale(),
  ]);
  return {
    locale,
    justNow: t("justNow"),
    yesterday: t("yesterday"),
    minutesAgo: (count) => t("minutesAgo", { count }),
    hoursAgo: (count) => t("hoursAgo", { count }),
    daysAgo: (count) => t("daysAgo", { count }),
  };
}
