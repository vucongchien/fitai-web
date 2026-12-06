import { Code, ConnectError } from "@connectrpc/connect";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { fetchAdminExercises } from "@/features/admin/api/admin-exercise-service";
import { AdminForbiddenView } from "@/features/admin/ui/admin-forbidden-view";
import { AdminSidebar } from "@/features/admin/ui/admin-sidebar";
import { getDisplayName } from "@/features/profile/server/get-display-name";
import { getAuthenticatedSession, isAdmin } from "@/shared/auth/session";
import { LocaleToggle } from "@/shared/i18n/locale-toggle";

export const metadata: Metadata = {
  title: "FITAI Admin Dashboard",
  description: "Administrative control panel for FITAI exercise catalog and user management.",
  robots: {
    index: false,
    follow: false,
  },
};

async function AdminLoadingFallback() {
  const tLayout = await getTranslations("common.admin.layout");
  return (
    <div className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center font-sans antialiased text-[var(--color-text-muted)] text-sm">
      <div className="flex items-center gap-3">
        <span className="size-3 rounded-full bg-[var(--color-action)] animate-ping" />
        <span>{tLayout("verifying")}</span>
      </div>
    </div>
  );
}

export async function AdminGate({ children }: { children: React.ReactNode }) {
  const [session, displayName, t] = await Promise.all([
    getAuthenticatedSession(),
    getDisplayName(),
    getTranslations("adminTraining"),
  ]);

  // 1. If not authenticated at all -> Redirect to admin login
  if (!session.accessToken) {
    redirect("/admin/login?redirect=/admin");
  }

  // 2. If authenticated but role is not ADMIN -> Show 403 Forbidden (Without deleting cookie)
  const isUserAdmin = await isAdmin();
  if (!isUserAdmin) {
    return <AdminForbiddenView userName={displayName} role={session.role} />;
  }

  // 3. User is authorized ADMIN -> Validate with backend & Render Admin Dashboard
  let pendingCount = 0;
  try {
    const pendingExercises = await fetchAdminExercises({
      // Drafts are the exercises awaiting an admin's approval.
      filters: { status: "created" },
      limit: 100,
    });
    pendingCount = pendingExercises.totalCount || pendingExercises.items.length;
  } catch (error) {
    const connectError = ConnectError.from(error);
    if (connectError.code === Code.Unauthenticated) {
      redirect("/admin/login?redirect=/admin");
    }
    if (connectError.code === Code.PermissionDenied) {
      return <AdminForbiddenView userName={displayName} role={session.role} />;
    }
    pendingCount = 0;
  }

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-text)] flex font-sans selection:bg-[var(--color-action-soft)] antialiased">
      {/* Sidebar */}
      <AdminSidebar
        pendingApprovalCount={pendingCount}
        trainingGroup={t("navGroup")}
        trainingLabel={t("title")}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="min-h-16 border-b border-[var(--color-border)] bg-[var(--color-surface)]/90 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-2 sticky top-0 z-30 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-[var(--color-recovery)] animate-pulse" />
            <span className="text-xs font-semibold text-[var(--color-text-muted)]">
              {tLayout("systemOperational")}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <LocaleToggle />
            <div className="px-3 py-1 rounded-full bg-[var(--color-action-soft)] border border-[color-mix(in_srgb,var(--color-action)_25%,transparent)] text-[var(--color-action)] text-xs font-bold">
              {tLayout("adminModeActive", { role: displayName || "Admin" })}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-3 sm:p-6 md:p-8 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AdminLoadingFallback />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}
