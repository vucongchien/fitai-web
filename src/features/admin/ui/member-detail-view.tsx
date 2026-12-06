"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Copy } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { KeyboardEvent } from "react";

import { toggleUserStatus } from "@/features/admin/api/admin-user-service";
import type { AdminUser } from "@/features/admin/domain/admin-types";
import { USER_STATUS_LABEL } from "@/features/admin/domain/admin-types";
import { memberHref, readMemberFilters } from "@/features/admin/model/member-navigation";
import { UserAccountPanel } from "@/features/admin/ui/user-account-panel";
import { UserAvatar } from "@/features/admin/ui/user-avatar";
import {
  UserPersonalRecordsPanel,
  UserWorkoutHistoryPanel,
} from "@/features/admin/ui/user-training-panels";
import { UserWalletPanel } from "@/features/admin/ui/user-wallet-panel";
import { WorkoutCoinTransaction } from "@/features/admin/ui/workout-coin-transaction";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";
import { toast } from "@/shared/ui/toast";

const tabs = [
  { id: "account", label: "Tài khoản" },
  { id: "history", label: "Lịch sử tập" },
  { id: "records", label: "Kỷ lục" },
  { id: "wallet", label: "Ví FitCoins" },
] as const;

type MemberTab = (typeof tabs)[number]["id"];

export function MemberDetailView({ user }: { user: AdminUser }) {
  const t = useTranslations("common.adminUsers");
  const params = useSearchParams();
  const filters = readMemberFilters(params);
  const activeTab = tabs.find((tab) => tab.id === params.get("tab"))?.id ?? "account";
  const transactionId = params.get("transaction");
  const [focusedTab, setFocusedTab] = useState<MemberTab | null>(null);
  const [status, setStatus] = useState(user.status);
  const tabId = useId();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (status: AdminUser["status"]) => toggleUserStatus(user.userId, status),
    onSuccess: (updated) => {
      setStatus(updated.status);
      return queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
  });

  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((tab) => tab.id === (focusedTab ?? activeTab));
    const last = tabs.length - 1;
    const positions: Partial<Record<string, number>> = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      Home: 0,
      End: last,
    };
    const next = positions[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }

  async function copyUserId() {
    try {
      await navigator.clipboard.writeText(user.userId);
      toast.success(t("copiedUserId"));
    } catch {
      toast.error(t("copyUserIdFailed"));
    }
  }

  return (
    <div className="space-y-5">
      <Link
        href={memberHref(filters)}
        className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-[var(--color-text-muted)] hover:text-[var(--color-action)]"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t("usersList")}
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-surface)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-6">
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-action-soft)] text-lg font-semibold text-[var(--color-action)]">
            <UserAvatar alt={user.displayName} size={56} src={user.avatarUrl} />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="font-display text-2xl font-semibold wrap-anywhere">
                {user.displayName}
              </h1>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
                  status === "active"
                    ? "bg-[var(--color-recovery-soft)] text-[var(--color-text)]"
                    : "bg-[var(--color-danger-soft)] text-[var(--color-danger)]",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-1.5 rounded-full",
                    status === "active" ? "bg-[var(--color-recovery)]" : "bg-current",
                  )}
                />
                {USER_STATUS_LABEL[status]}
              </span>
            </div>
            <p className="text-sm wrap-anywhere text-[var(--color-text-muted)]">{user.email}</p>
          </div>
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={copyUserId}
          aria-label={t("copyUserId")}
          className="max-w-full text-xs"
        >
          <Copy aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="min-w-0 truncate font-mono" title={user.userId}>
            {user.userId}
          </span>
        </Button>
      </header>

      <div className="space-y-5">
        <div
          role="tablist"
          aria-label={t("userDetailTitle")}
          tabIndex={-1}
          className="flex gap-2 overflow-x-auto border-b border-[var(--color-border)]"
          onKeyDown={handleTabKeyDown}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setFocusedTab(null);
          }}
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              id={`${tabId}-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              tabIndex={(focusedTab ?? activeTab) === tab.id ? 0 : -1}
              onFocus={() => setFocusedTab(tab.id)}
              onClick={() =>
                window.history.replaceState(null, "", memberHref(filters, user.userId, tab.id))
              }
              className={cn(
                "relative min-h-11 shrink-0 cursor-pointer px-3 py-2 whitespace-nowrap outline-offset-[-2px] sm:px-5",
                activeTab === tab.id
                  ? "text-[var(--color-action)] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-t-sm after:bg-[var(--color-action)]"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]",
              )}
            >
              <span className="text-sm font-semibold">{tab.label}</span>
            </button>
          ))}
        </div>
        <div role="tabpanel" aria-labelledby={`${tabId}-${activeTab}`} tabIndex={0}>
          {activeTab === "account" && (
            <UserAccountPanel
              user={{ ...user, status }}
              onToggleStatus={async (_userId, statusToToggle) => {
                await mutation.mutateAsync(statusToToggle);
              }}
            />
          )}
          {activeTab === "history" && (
            <UserWorkoutHistoryPanel userId={user.userId} filters={filters} />
          )}
          {activeTab === "records" && <UserPersonalRecordsPanel userId={user.userId} />}
          {activeTab === "wallet" && (
            <div className="space-y-4">
              {transactionId && (
                <WorkoutCoinTransaction
                  userId={user.userId}
                  selection={{ transactionId, cursor: params.get("ledgerCursor") ?? "" }}
                  onClose={() =>
                    window.history.replaceState(
                      null,
                      "",
                      memberHref(filters, user.userId, "wallet"),
                    )
                  }
                />
              )}
              <UserWalletPanel userId={user.userId} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
