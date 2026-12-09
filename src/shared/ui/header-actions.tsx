"use client";

import { Bell, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import type { ReactNode } from "react";

import { listNotificationsAction } from "@/features/notification/server/notification-actions";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

interface HeaderActionsProps {
  hasNotifications?: boolean;
  search?: ReactNode;
}

class NotificationBadgeStore {
  private hasUnread = false;
  private fetched = false;
  private fetching = false;
  private version = 0;
  private listeners = new Set<() => void>();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    if (!this.fetched && !this.fetching && typeof window !== "undefined") {
      void this.refresh();
    }
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.hasUnread;

  setHasUnread(value: boolean) {
    this.version += 1;
    this.fetched = true;
    if (this.hasUnread === value) {
      return;
    }
    this.hasUnread = value;
    this.listeners.forEach((l) => l());
  }

  async refresh() {
    const requestVersion = ++this.version;
    this.fetching = true;
    try {
      const res = await listNotificationsAction(10, 0);
      if (requestVersion !== this.version) {
        return;
      }
      this.hasUnread = res.notifications.some((n) => !n.isRead);
      this.fetched = true;
      this.listeners.forEach((l) => l());
    } catch {
      if (requestVersion !== this.version) {
        return;
      }
      this.hasUnread = false;
      this.listeners.forEach((l) => l());
    } finally {
      if (requestVersion === this.version) {
        this.fetching = false;
      }
    }
  }
}

export const notificationBadgeStore = new NotificationBadgeStore();

export function HeaderActions({ hasNotifications, search }: HeaderActionsProps) {
  const t = useTranslations("common");
  const storeUnread = useSyncExternalStore(
    notificationBadgeStore.subscribe,
    notificationBadgeStore.getSnapshot,
    () => false,
  );

  // Derive unread badge directly during render: prop has highest precedence
  const unreadState = typeof hasNotifications === "boolean" ? hasNotifications : storeUnread;

  return (
    <div className="header-actions">
      {search === undefined ? (
        <Link
          aria-label={t("header.searchExercises")}
          className="header-actions__button"
          href="/search"
          prefetch
          transitionTypes={NAV_FORWARD}
        >
          <Search aria-hidden="true" size={18} strokeWidth={2} />
        </Link>
      ) : (
        search
      )}
      <Link
        aria-label={unreadState ? t("nav.notificationsUnread") : t("nav.notifications")}
        className="header-actions__button"
        data-badge={unreadState || undefined}
        href="/notifications"
        transitionTypes={NAV_FORWARD}
      >
        <Bell aria-hidden="true" size={18} strokeWidth={2} />
      </Link>
    </div>
  );
}
