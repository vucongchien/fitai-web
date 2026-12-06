import { cacheLife } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";

import { getNotificationSettingsAction } from "@/features/notification/server/notification-actions";
import { ProfileSettingsView } from "@/features/profile/components/profile-settings-view";
import { getProfileData } from "@/features/profile/server/get-profile-data";
import { isBrand } from "@/shared/auth/session";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "Settings | FITAI" };
export const prefetch = "partial";

// Private per-session cache with a 5-minute stale; profile and notification saves revalidate /settings.
async function loadSettingsData() {
  "use cache: private";
  cacheLife("minutes");
  return Promise.all([
    getProfileData(),
    getNotificationSettingsAction().catch((error) => {
      unstable_rethrow(error);
      console.error("[SettingsContent] failed to load notification settings:", error);
      return null;
    }),
  ]);
}

async function SettingsContent() {
  const [[profileData, notificationSettings], isBrandAccount] = await Promise.all([
    loadSettingsData(),
    isBrand(),
  ]);
  return (
    <I18nClientProvider namespaces={["profile"]}>
      <ProfileSettingsView
        initialNotificationSettings={notificationSettings}
        isBrandAccount={isBrandAccount}
        profile={profileData}
      />
    </I18nClientProvider>
  );
}

function SettingsSkeleton() {
  return (
    <div className="min-h-screen bg-white pb-20">
      <header className="focused-header">
        <div className="focused-header__back" />
        <div className="h-6 w-24 bg-neutral-200 animate-pulse rounded-md justify-self-center" />
        <span className="focused-header__spacer" />
      </header>
      <main className="max-w-[560px] mx-auto px-4 pt-4 space-y-6">
        <div className="h-72 rounded-2xl bg-neutral-100 animate-pulse" />
        <div className="h-20 rounded-2xl bg-neutral-100 animate-pulse" />
        <div className="h-20 rounded-2xl bg-neutral-100 animate-pulse" />
        <div className="h-13 rounded-2xl bg-neutral-200 animate-pulse" />
      </main>
    </div>
  );
}

export default function ProfileSettingsPage() {
  return (
    <I18nClientProvider namespaces={["settings", "onboarding"]}>
      <PageTransition>
        <Suspense fallback={<SettingsSkeleton />}>
          <SettingsContent />
        </Suspense>
      </PageTransition>
    </I18nClientProvider>
  );
}
