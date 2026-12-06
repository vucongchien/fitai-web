"use client";

import { Check, Copy, Mail, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { AdminUser } from "@/features/admin/domain/admin-types";
import { USER_ROLE_LABEL, USER_STATUS_LABEL } from "@/features/admin/domain/admin-types";
import { UserAccountPanel } from "@/features/admin/ui/user-account-panel";
import { UserAvatar } from "@/features/admin/ui/user-avatar";
import { useScrollLock } from "@/shared/lib/use-scroll-lock";

interface UserDialogProps {
  user: AdminUser;
  onClose: () => void;
  onToggleStatus?: (userId: string, currentStatus?: AdminUser["status"]) => Promise<void>;
}

export function UserDialog({ user, onClose, onToggleStatus }: UserDialogProps) {
  const t = useTranslations("common.adminUsers");
  useScrollLock(true);
  const [copiedId, setCopiedId] = useState(false);
  const isBanned = user.status === "banned";
  const isAdmin = user.role === "admin";
  const isBrand = user.role === "brand";

  const handleCopyId = () => {
    void navigator.clipboard.writeText(user.userId).catch(() => {});
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-neutral-200/80 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Top Control Bar */}
        <div className="px-5 pt-4 pb-1 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
            {isAdmin
              ? "Quản trị viên hệ thống"
              : isBrand
                ? "Đối tác thương mại"
                : "Hồ sơ thành viên"}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("closeModal")}
            className="size-7 rounded-full hover:bg-neutral-100 text-neutral-400 hover:text-neutral-700 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Profile Style Header */}
        <div className="px-5 py-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-bold text-neutral-900 tracking-tight leading-tight truncate">
                {user.displayName || "Thành viên FITAI"}
              </h2>

              <p className="text-[13px] text-neutral-500 font-normal mt-0.5 truncate flex items-center gap-1">
                <Mail className="size-3 text-neutral-400 shrink-0" />
                <span className="truncate">{user.email || "Chưa thiết lập email"}</span>
              </p>

              <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                <span
                  className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border ${
                    isAdmin
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200/70"
                      : isBrand
                        ? "bg-purple-50 text-purple-700 border-purple-200/70"
                        : "bg-neutral-100 text-neutral-700 border-neutral-200/80"
                  }`}
                >
                  {USER_ROLE_LABEL[user.role]}
                </span>

                {user.isBot && (
                  <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md border bg-amber-50 text-amber-700 border-amber-200/70">
                    {t("aiBotSim")}
                  </span>
                )}

                <span
                  className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border flex items-center gap-1 ${
                    isBanned
                      ? "bg-rose-50 text-rose-700 border-rose-200/70"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${isBanned ? "bg-rose-500" : "bg-emerald-500"}`}
                  />
                  {USER_STATUS_LABEL[user.status]}
                </span>

                <button
                  type="button"
                  onClick={handleCopyId}
                  title={t("copyUserId")}
                  className="px-1.5 py-0.5 rounded-md bg-neutral-100 hover:bg-neutral-200/70 text-neutral-500 hover:text-neutral-800 text-[10px] font-mono flex items-center gap-1 cursor-pointer transition-colors border border-neutral-200/60"
                >
                  <span>{user.userId.slice(0, 8)}...</span>
                  {copiedId ? (
                    <Check className="size-2.5 text-emerald-600" />
                  ) : (
                    <Copy className="size-2.5 text-neutral-400" />
                  )}
                </button>
              </div>
            </div>

            {/* Avatar Circle */}
            <div className="relative h-15 w-15 flex-shrink-0 overflow-hidden rounded-full ring-1 ring-neutral-200/90 bg-neutral-100 flex items-center justify-center font-bold text-lg text-neutral-700">
              <UserAvatar alt={user.displayName} size={60} src={user.avatarUrl} />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5">
          <UserAccountPanel user={user} onToggleStatus={onToggleStatus} />
        </div>
      </div>
    </div>
  );
}
