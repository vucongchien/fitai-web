import "@/app/globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { ForegroundPushListener } from "@/shared/push/foreground-push-listener";
import { AppSidebar } from "@/shared/ui/app-sidebar";
import { SideInspectorPanel } from "@/shared/ui/side-panel/side-inspector-panel";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function FocusedLayout({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell flex flex-col md:flex-row min-h-screen bg-[var(--color-canvas)]">
      <ForegroundPushListener />
      <AppSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <div className="focused-shell flex-1">{children}</div>
      </div>
      <I18nClientProvider namespaces={["workout"]}>
        <SideInspectorPanel />
      </I18nClientProvider>
    </div>
  );
}
