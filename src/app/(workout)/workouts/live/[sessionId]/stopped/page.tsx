import { Suspense } from "react";

import { PainStopView } from "@/features/workout/ui/live/pain-stop-view";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata } from "@/shared/i18n/server";

export const generateMetadata = () => getLocalizedMetadata("workoutStopped");

export default function SessionStoppedPage() {
  return (
    <Suspense fallback={null}>
      <ScopedI18nProvider namespaces={["common", "live"]}>
        <PainStopView />
      </ScopedI18nProvider>
    </Suspense>
  );
}
