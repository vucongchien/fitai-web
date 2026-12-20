"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Ban, CheckCircle, Eye, Shield, type LucideIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";

import { fetchAdminUsers, toggleUserStatus } from "@/features/admin/api/admin-user-service";
import type {
  AdminUser,
  AdminUserRole,
  UserAdminFilters,
} from "@/features/admin/domain/admin-types";
import { USER_ROLE_LABEL, USER_STATUS_LABEL } from "@/features/admin/domain/admin-types";
import { memberHref, readMemberFilters } from "@/features/admin/model/member-navigation";
import { AdminTable, type Column } from "@/features/admin/ui/admin-table";
import { UserAvatar } from "@/features/admin/ui/user-avatar";
import { UserDialog } from "@/features/admin/ui/user-dialog";
import { UserFilters } from "@/features/admin/ui/user-filters";

const userKey = (user: AdminUser) => user.userId;

interface UserColumnHandlers {
  onView: (user: AdminUser) => void;
  getDetailHref?: (user: AdminUser) => string;
  onToggleStatus: (userId: string, currentStatus?: AdminUser["status"]) => void;
  isToggling: boolean;
  infoColumnHeader?: string;
  t: (key: string) => string;
  format: ReturnType<typeof useFormatter>;
}

const detailActionClass =
  "p-1.5 rounded-[var(--radius-input)] hover:bg-[var(--color-action-soft)] text-[var(--color-text-muted)] hover:text-[var(--color-action)] transition-colors cursor-pointer";

function buildUserColumns({
  isToggling,
  onToggleStatus,
  onView,
  getDetailHref,
  infoColumnHeader = "Account Info",
  t,
  format,
}: UserColumnHandlers): Column<AdminUser>[] {
  return [
    {
      header: infoColumnHeader,
      cell: (u) => (
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-full bg-[var(--color-action)] flex items-center justify-center text-[var(--color-action-contrast)] font-bold text-xs shrink-0 overflow-hidden shadow-xs">
            <UserAvatar alt={u.displayName} size={36} src={u.avatarUrl} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {getDetailHref ? (
                <Link
                  href={getDetailHref(u)}
                  prefetch={false}
                  onClick={(event) => event.stopPropagation()}
                  className="truncate text-sm font-bold text-[var(--color-text)] hover:text-[var(--color-action)] hover:underline"
                >
                  {u.displayName}
                </Link>
              ) : (
                <h4 className="font-bold text-[var(--color-text)] text-sm truncate">
                  {u.displayName}
                </h4>
              )}
              {u.isBot && (
                <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20 shrink-0">
                  {t("aiBot")}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--color-text-muted)] truncate">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      header: "Role",
      cell: (u) => (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[var(--color-action-soft)] text-[var(--color-action)] border border-[var(--color-action)]/20">
          <Shield className="size-3 text-[var(--color-action)]" />
          <span>{USER_ROLE_LABEL[u.role] ?? u.role}</span>
        </span>
      ),
    },
    {
      header: "Status",
      cell: (u) => (
        <span
          className={`inline-flex items-center gap-1 py-0.5 px-2.5 rounded-full text-xs font-bold border ${
            u.status === "active"
              ? "bg-[var(--color-recovery-soft)] text-[var(--color-recovery)] border-[var(--color-recovery)]/30"
              : "bg-[var(--color-effort-soft)] text-[var(--color-effort)] border-[var(--color-effort)]/30"
          }`}
        >
          <span className="size-1.5 rounded-full bg-current" />
          <span>{USER_STATUS_LABEL[u.status]}</span>
        </span>
      ),
    },
    {
      header: "Provider",
      cell: (u) => (
        <span className="text-xs font-medium text-[var(--color-text-muted)] capitalize">
          {u.provider}
        </span>
      ),
    },
    {
      header: "Joined Date",
      cell: (u) => (
        <span className="text-xs text-[var(--color-text)] font-mono">
          {u.createdAt ? format.dateTime(new Date(u.createdAt)) : "—"}
        </span>
      ),
    },
    {
      header: "Actions",
      className: "text-right",
      cell: (u) => {
        const isActive = u.status === "active";
        return (
          <div className="flex items-center justify-end gap-1.5">
            {getDetailHref ? (
              <Link
                href={getDetailHref(u)}
                prefetch={false}
                aria-label={`Xem chi tiết ${u.displayName}`}
                onClick={(event) => event.stopPropagation()}
                className={detailActionClass}
              >
                <Eye aria-hidden="true" className="size-4" />
              </Link>
            ) : (
              <button
                type="button"
                title={t("viewDetails")}
                onClick={(event) => {
                  event.stopPropagation();
                  onView(u);
                }}
                className={detailActionClass}
              >
                <Eye className="size-4" />
              </button>
            )}
            <button
              type="button"
              title={isActive ? "Ban Account" : "Unban Account"}
              disabled={isToggling}
              onClick={(e) => {
                e.stopPropagation();
                onToggleStatus(u.userId, u.status);
              }}
              className={`px-2.5 py-1.5 rounded-[var(--radius-input)] text-xs font-bold inline-flex items-center gap-1 border transition-colors cursor-pointer ${
                isActive
                  ? "bg-[var(--color-effort-soft)] hover:bg-[var(--color-effort)]/20 text-[var(--color-effort)] border-[var(--color-effort)]/30"
                  : "bg-[var(--color-recovery-soft)] hover:bg-[var(--color-recovery)]/20 text-[var(--color-recovery)] border-[var(--color-recovery)]/30"
              }`}
            >
              {isActive ? (
                <>
                  <Ban className="size-3.5" />
                  <span>
                    {u.role === "admin" ? "Revoke" : u.role === "brand" ? "Suspend" : "Ban"}
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle className="size-3.5" />
                  <span>
                    {u.role === "admin" ? "Restore" : u.role === "brand" ? "Activate" : "Unban"}
                  </span>
                </>
              )}
            </button>
          </div>
        );
      },
    },
  ];
}

export interface AccountManagementViewProps {
  accountRole: AdminUserRole;
  title: string;
  description: string;
  badgeLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  infoColumnHeader?: string;
  icon?: LucideIcon;
}

export function AccountManagementView({
  accountRole,
  title,
  description,
  badgeLabel,
  emptyTitle,
  emptyDescription,
  infoColumnHeader,
  icon: HeaderIcon,
}: AccountManagementViewProps) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [localFilters, setLocalFilters] = useState<UserAdminFilters>({
    q: "",
    status: "all",
    role: accountRole,
  });
  const isMemberList = accountRole === "user";
  const filters = useMemo(
    () => (isMemberList ? readMemberFilters(searchParams) : localFilters),
    [isMemberList, localFilters, searchParams],
  );

  const setFilters = useCallback(
    (nextFilters: UserAdminFilters) => {
      if (isMemberList) {
        window.history.replaceState(null, "", memberHref(nextFilters));
        return;
      }
      setLocalFilters(nextFilters);
    },
    [isMemberList],
  );

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);

  const queryKey = useMemo(() => ["admin-users", accountRole, filters], [accountRole, filters]);

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
    error,
    refetch,
  } = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam = null }) =>
      fetchAdminUsers({
        cursor: pageParam,
        limit: 10,
        filters: { ...filters, role: accountRole },
      }),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    initialPageParam: null as string | null,
  });

  const users = useMemo(() => data?.pages.flatMap((page) => page.items) ?? [], [data]);
  const activeSelectedUser = useMemo(
    () =>
      selectedUser ? (users.find((u) => u.userId === selectedUser.userId) ?? selectedUser) : null,
    [selectedUser, users],
  );
  const totalCount = useMemo(() => {
    if (filters.hideBots) {
      return users.length;
    }
    const rawTotal = data?.pages[0]?.totalCount ?? 0;
    return Math.max(rawTotal, users.length);
  }, [data?.pages, filters.hideBots, users.length]);

  const toggleMutation = useMutation({
    mutationFn: ({
      userId,
      currentStatus,
    }: {
      userId: string;
      currentStatus?: AdminUser["status"];
    }) => toggleUserStatus(userId, currentStatus),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
  });

  const getDetailHref = useCallback(
    (user: AdminUser) => memberHref(filters, user.userId),
    [filters],
  );
  const handleOpenView = useCallback(
    (user: AdminUser) => {
      if (isMemberList) {
        router.push(getDetailHref(user));
        return;
      }
      setSelectedUser(user);
      setIsDialogOpen(true);
    },
    [getDetailHref, isMemberList, router],
  );

  const handleCloseDialog = useCallback(() => setIsDialogOpen(false), []);

  const handleResetFilters = useCallback(() => {
    setFilters({ q: "", status: "all", role: accountRole });
  }, [accountRole, setFilters]);

  const handleRetry = useCallback(() => {
    void refetch();
  }, [refetch]);

  const handleToggleStatus = useCallback(
    async (userId: string, currentStatus?: AdminUser["status"]) => {
      await toggleMutation.mutateAsync({ userId, currentStatus });
    },
    [toggleMutation],
  );

  const t = useTranslations("common.adminUsers");
  const format = useFormatter();
  const columns = useMemo(
    () =>
      buildUserColumns({
        isToggling: toggleMutation.isPending,
        onToggleStatus: handleToggleStatus,
        onView: handleOpenView,
        getDetailHref: isMemberList ? getDetailHref : undefined,
        infoColumnHeader,
        t,
        format,
      }),
    [
      format,
      getDetailHref,
      handleOpenView,
      handleToggleStatus,
      infoColumnHeader,
      isMemberList,
      t,
      toggleMutation.isPending,
    ],
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[var(--color-text)] flex items-center gap-2 font-display">
            {HeaderIcon && <HeaderIcon className="size-5 text-[var(--color-action)]" />}
            <span>{title}</span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--color-action-soft)] text-[var(--color-action)] text-xs font-bold border border-[var(--color-action)]/20">
              {totalCount} {badgeLabel}
            </span>
          </h1>
          <p className="text-xs text-[var(--color-text-muted)] mt-1">{description}</p>
        </div>
      </div>

      <UserFilters
        filters={filters}
        onChange={setFilters}
        onReset={handleResetFilters}
        showRoleFilter={false}
        showBotToggle={accountRole === "user"}
      />

      <AdminTable
        columns={columns}
        data={users}
        keyExtractor={userKey}
        isLoading={isLoading}
        isFetchingNextPage={isFetchingNextPage}
        hasNextPage={hasNextPage}
        fetchNextPage={fetchNextPage}
        error={isError ? (error as Error) : null}
        onRetry={handleRetry}
        onRowClick={handleOpenView}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
      />

      {isDialogOpen && activeSelectedUser && (
        <UserDialog
          key={activeSelectedUser.userId}
          user={activeSelectedUser}
          onClose={handleCloseDialog}
          onToggleStatus={handleToggleStatus}
        />
      )}
    </div>
  );
}
