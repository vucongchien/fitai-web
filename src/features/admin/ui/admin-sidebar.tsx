"use client";

import {
  Activity,
  ArrowLeft,
  Building2,
  ChartNoAxesCombined,
  ChevronRight,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Shield,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useState } from "react";

import { AdminObservabilityLinks } from "./admin-observability-links";

export interface AdminSidebarProps {
  pendingApprovalCount?: number;
  trainingGroup: string;
  trainingLabel: string;
}

export function AdminSidebar({
  pendingApprovalCount = 0,
  trainingGroup,
  trainingLabel,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const t = useTranslations("common.admin.sidebar");
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/admin/login");
      router.refresh();
      setIsLoggingOut(false);
    }
  };

  const navItems = [
    {
      label: "Tổng quan",
      href: "/admin",
      icon: LayoutDashboard,
    },
    {
      label: "Exercise Catalog",
      href: "/admin/exercises",
      icon: Dumbbell,
      badge: pendingApprovalCount > 0 ? pendingApprovalCount : undefined,
    },
    {
      label: "AI Rules & Voice",
      href: "/admin/motion-specs",
      icon: Sparkles,
    },
    {
      label: "AI & Token",
      href: "/admin/ai-usage",
      icon: ChartNoAxesCombined,
    },
    {
      label: "Members (Users)",
      href: "/admin/users",
      icon: Users,
    },
    {
      label: "Admin Staff",
      href: "/admin/admins",
      icon: ShieldCheck,
    },
    {
      label: "Brand Partners",
      href: "/admin/brands",
      icon: Building2,
    },
    {
      label: "Sponsored Posts",
      href: "/admin/sponsored-posts",
      icon: Megaphone,
    },
    {
      label: trainingLabel,
      href: "/admin/insights/training",
      icon: Activity,
      group: trainingGroup,
    },
  ];

  return (
    <aside className="w-16 shrink-0 border-r border-[var(--color-border)] bg-[var(--color-surface)] min-h-screen flex flex-col justify-between p-2 selection:bg-[var(--color-action-soft)] md:w-64 md:p-4">
      <div className="space-y-6">
        {/* Brand Header */}
        <div className="flex items-center justify-center gap-3 py-2 md:justify-start md:px-3">
          <div className="size-10 rounded-[var(--radius-input)] bg-[var(--color-action)] flex items-center justify-center text-[var(--color-action-contrast)] font-bold shadow-md shadow-[var(--color-action-soft)]">
            <LayoutDashboard className="size-5" />
          </div>
          <div className="max-md:sr-only">
            <h1 className="font-bold text-[var(--color-text)] tracking-tight text-base font-display">
              {t("brand")}
            </h1>
            <p className="text-xs text-[var(--color-action)] font-semibold flex items-center gap-1">
              <Shield className="size-3" /> {t("controlPanel")}
            </p>
          </div>
        </div>

        {/* Navigation List */}
        <nav className="space-y-1.5">
          <div className="px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)] max-md:sr-only">
            {t("menuAria")}
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));

            return (
              <Fragment key={item.href}>
                {item.group && (
                  <div className="border-t border-[var(--color-border)] px-3 pt-3 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)] max-md:sr-only">
                    {item.group}
                  </div>
                )}
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  title={item.label}
                  className={`group flex min-h-11 items-center justify-center px-2 py-2.5 rounded-[var(--radius-input)] text-sm font-medium md:justify-between md:px-3.5 ${
                    isActive
                      ? "bg-[var(--color-surface-subtle)] text-[var(--color-action)]"
                      : "text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      className={`size-4.5 ${
                        isActive
                          ? "text-[var(--color-action)]"
                          : "text-[var(--color-text-muted)] group-hover:text-[var(--color-text)]"
                      }`}
                    />
                    <span className="max-md:sr-only">{item.label}</span>
                  </div>

                  <div className="hidden items-center gap-2 md:flex">
                    {item.badge !== undefined && (
                      <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-[var(--color-action-soft)] text-[var(--color-action)] border border-[color-mix(in_srgb,var(--color-action)_25%,transparent)]">
                        {item.badge}
                      </span>
                    )}
                    <ChevronRight
                      className={`size-3.5 ${
                        isActive
                          ? "text-[var(--color-action)]"
                          : "opacity-0 group-hover:opacity-100 text-[var(--color-text-muted)]"
                      }`}
                    />
                  </div>
                </Link>
              </Fragment>
            );
          })}
        </nav>

        <AdminObservabilityLinks />
      </div>

      {/* Footer Info & Back to Client App */}
      <div className="pt-4 border-t border-[var(--color-border)] space-y-3">
        <div className="hidden px-3 py-2 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] border border-[var(--color-border)] items-center gap-3 shadow-2xs md:flex">
          <div className="size-8 rounded-full bg-[var(--color-action-soft)] text-[var(--color-action)] font-bold flex items-center justify-center text-xs border border-[color-mix(in_srgb,var(--color-action)_25%,transparent)]">
            {t("adBadge")}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-[var(--color-text)] truncate">
              {t("systemAdmin")}
            </p>
            <p className="text-[11px] text-[var(--color-text-muted)] truncate">
              {t("adminControlPanel")}
            </p>
          </div>
        </div>

        <Link
          href="/"
          className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-[var(--radius-input)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-subtle)] text-[var(--color-text)] text-xs font-semibold border border-[var(--color-border)] transition-colors shadow-2xs"
        >
          <ArrowLeft className="size-3.5" />
          <span className="max-md:sr-only">{t("returnClient")}</span>
        </Link>

        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={isLoggingOut}
          className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-[var(--radius-input)] bg-[var(--color-danger-soft)] hover:opacity-90 disabled:opacity-60 text-[var(--color-danger)] text-xs font-semibold border border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)] transition-colors cursor-pointer"
        >
          <LogOut className="size-3.5" />
          <span className="max-md:sr-only">{isLoggingOut ? "Signing out..." : "Sign out"}</span>
        </button>
      </div>
    </aside>
  );
}
