import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import {
  mapNotificationDtoToViewModel,
  type NotificationItemViewModel,
} from "@/features/notification/model/notification-routing";
import { listNotificationsAction } from "@/features/notification/server/notification-actions";
import { getNotificationTimeFormat } from "@/features/notification/server/notification-time-format";
import { NotificationsView } from "@/features/notification/ui/notifications-view";

export const metadata = { title: "Notifications | FITAI" };

const INITIAL_PAGE_SIZE = 20;

async function NotificationsContent() {
  let initialNotifications: NotificationItemViewModel[] = [];
  let initialTotalCount = 0;

  try {
    const [result, timeFormat] = await Promise.all([
      listNotificationsAction(INITIAL_PAGE_SIZE, 0),
      getNotificationTimeFormat(),
    ]);
    initialNotifications = result.notifications.map((item) =>
      mapNotificationDtoToViewModel(item, timeFormat),
    );
    initialTotalCount = result.totalCount;
  } catch (error) {
    unstable_rethrow(error);
    console.error("[NotificationsPage] failed to load notifications on server:", error);
  }

  const viewKey = `${initialNotifications[0]?.id ?? "empty"}:${initialTotalCount}:${initialNotifications[0]?.body ?? ""}`;

  return (
    <NotificationsView
      key={viewKey}
      initialNotifications={initialNotifications}
      initialTotalCount={initialTotalCount}
      pageSize={INITIAL_PAGE_SIZE}
    />
  );
}

async function NotificationsSkeleton() {
  const t = await getTranslations("common.notifications");
  return (
    <div
      aria-busy="true"
      aria-label={t("loading")}
      className="min-h-screen bg-white pb-20"
    >
      <main className="max-w-[560px] mx-auto px-4 pt-4 space-y-3">
        <div className="h-7 w-40 bg-neutral-200 animate-pulse rounded-md" />
        <div className="h-16 rounded-2xl bg-neutral-100 animate-pulse" />
        <div className="h-16 rounded-2xl bg-neutral-100 animate-pulse" />
        <div className="h-16 rounded-2xl bg-neutral-100 animate-pulse" />
      </main>
    </div>
  );
}

/** Streams instead of blocking: the skeleton paints on click, notifications stay uncached. */
export default function NotificationsPage() {
  return (
    <Suspense fallback={<NotificationsSkeleton />}>
      <NotificationsContent />
    </Suspense>
  );
}
