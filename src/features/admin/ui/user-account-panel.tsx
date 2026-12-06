"use client";

import { Lock, ShieldAlert, Unlock } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import type { AdminUser } from "@/features/admin/domain/admin-types";
import { USER_ROLE_LABEL } from "@/features/admin/domain/admin-types";
import { Button } from "@/shared/ui/button";
import { toast } from "@/shared/ui/toast";

const accountActions = {
  admin: {
    title: "Bảo mật quyền Admin",
    active: "Tài khoản có quyền quản trị hệ thống.",
    banned: "Nhân sự này đã bị thu hồi quyền truy cập quản trị.",
    lock: "Thu hồi quyền truy cập Admin",
    unlock: "Khôi phục quyền truy cập Admin",
  },
  brand: {
    title: "Tình trạng đối tác",
    active: "Tài khoản đối tác đang hoạt động.",
    banned: "Tài khoản đối tác đã tạm ngưng hoạt động.",
    lock: "Tạm ngưng đối tác thương mại",
    unlock: "Kích hoạt lại đối tác",
  },
  user: {
    title: "Bảo mật tài khoản",
    active: "Người dùng có thể đăng nhập và ghi nhận buổi tập.",
    banned: "Tài khoản hiện đang bị khóa.",
    lock: "Khóa tài khoản học viên",
    unlock: "Mở khóa tài khoản học viên",
  },
};

export function UserAccountPanel({
  user,
  onToggleStatus,
}: {
  user: AdminUser;
  onToggleStatus?: (userId: string, status: AdminUser["status"]) => Promise<void>;
}) {
  const t = useTranslations("common.adminUsers");
  const format = useFormatter();
  const [isToggling, setIsToggling] = useState(false);
  const isBanned = user.status === "banned";
  const account = accountActions[user.role];

  async function handleToggleStatus() {
    if (!onToggleStatus || isToggling) return;
    setIsToggling(true);
    try {
      await onToggleStatus(user.userId, user.status);
    } catch {
      toast.error(t("statusError"));
    } finally {
      setIsToggling(false);
    }
  }

  return (
    <div className="@container">
      <div className="grid gap-4 @min-[42rem]:grid-cols-2">
        <section className="space-y-4 rounded-[var(--radius-surface)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <h2 className="font-semibold">{t("systemInfo")}</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--color-text-muted)]">{t("authProvider")}</dt>
              <dd className="font-medium capitalize">{user.provider}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--color-text-muted)]">{t("createdAt")}</dt>
              <dd className="font-medium tabular-nums">
                {format.dateTime(new Date(user.createdAt))}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--color-text-muted)]">{t("roleLabel")}</dt>
              <dd className="font-medium">{USER_ROLE_LABEL[user.role]}</dd>
            </div>
          </dl>
        </section>
        <section className="space-y-4 rounded-[var(--radius-surface)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <ShieldAlert aria-hidden="true" className="size-4 text-[var(--color-text-muted)]" />
            {account.title}
          </h2>
          <p className="text-sm text-[var(--color-text-muted)]">
            {isBanned ? account.banned : account.active}
          </p>
          {onToggleStatus && (
            <Button
              type="button"
              variant={isBanned ? "secondary" : "danger"}
              loading={isToggling}
              onClick={handleToggleStatus}
            >
              {isBanned ? (
                <Unlock aria-hidden="true" className="size-4" />
              ) : (
                <Lock aria-hidden="true" className="size-4" />
              )}
              {isBanned ? account.unlock : account.lock}
            </Button>
          )}
        </section>
      </div>
    </div>
  );
}
