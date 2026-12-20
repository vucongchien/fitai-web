import "@/app/globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { GenerationWatcher } from "@/features/roadmap/ui/generation-watcher";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { ForegroundPushListener } from "@/shared/push/foreground-push-listener";
import { AppShell } from "@/shared/ui/app-shell";
import { SideInspectorPanel } from "@/shared/ui/side-panel/side-inspector-panel";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      <ForegroundPushListener />
      <GenerationWatcher />
      <div className="relative min-h-screen bg-white sm:bg-canvas px-0 sm:px-4 pt-0 sm:pt-4 pb-8">
        <div className="w-full max-w-[640px] mx-auto bg-white overflow-hidden shadow-none rounded-none border-0 sm:rounded-[24px] sm:border sm:border-neutral-300">
          {children}
        </div>
        <I18nClientProvider namespaces={["workout"]}>
          <SideInspectorPanel />
        </I18nClientProvider>
      </div>
    </AppShell>
  );
}
