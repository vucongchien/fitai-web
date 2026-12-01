import { connection } from "next/server";
import { Suspense } from "react";

import {
  mapNotificationDtoToViewModel,
  type NotificationItemViewModel,
} from "@/features/notification/model/notification-routing";
import { listNotificationsAction } from "@/features/notification/server/notification-actions";
import { NotificationsView } from "@/features/notification/ui/notifications-view";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";

export const instant = false;

const INITIAL_PAGE_SIZE = 20;

async function NotificationsContent() {
  await connection();
  let initialNotifications: NotificationItemViewModel[] = [];
  let initialTotalCount = 0;

  try {
    const result = await listNotificationsAction(INITIAL_PAGE_SIZE, 0);
    initialNotifications = result.notifications.map(mapNotificationDtoToViewModel);
    initialTotalCount = result.totalCount;
  } catch (error) {
    console.error("[NotificationsPage] failed to load notifications on server:", error);
  }

  const viewKey = `${initialNotifications[0]?.id ?? "empty"}:${initialTotalCount}:${initialNotifications[0]?.body ?? ""}`;

  return (
    <ScopedI18nProvider namespaces={["common", "social"]}>
      <NotificationsView
        key={viewKey}
        initialNotifications={initialNotifications}
        initialTotalCount={initialTotalCount}
        pageSize={INITIAL_PAGE_SIZE}
      />
    </ScopedI18nProvider>
  );
}

export default function NotificationsPage() {
  return (
    <Suspense fallback={null}>
      <NotificationsContent />
    </Suspense>
  );
}
