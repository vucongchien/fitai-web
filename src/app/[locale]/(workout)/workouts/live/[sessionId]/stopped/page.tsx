import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Suspense } from "react";

import { getWorkoutRetryPlan } from "@/features/workout/server/get-workout-retry-plan";
import { PainStopView } from "@/features/workout/ui/live/pain-stop-view";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { buttonVariants } from "@/shared/ui/button";

export const metadata = { title: "Session stopped | FITAI" };

type StoppedProps = {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ mode?: string }>;
};

async function StoppedContent({ params, searchParams }: StoppedProps) {
  if ((await searchParams).mode !== "ended") return <PainStopView />;
  const t = await getTranslations("live.stoppedPage");
  const { sessionId } = await params;
  const planId = await getWorkoutRetryPlan(sessionId);
  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p>{t("subtitle")}</p>
      <div className="flex flex-wrap gap-3">
        {planId ? (
          <Link
            prefetch={false}
            className={buttonVariants()}
            href={`/workouts/live/${encodeURIComponent(planId)}`}
          >
            {t("trainAgain")}
          </Link>
        ) : null}
        <Link className={buttonVariants({ variant: "secondary" })} href="/roadmap">
          {t("backToRoadmap")}
        </Link>
      </div>
    </main>
  );
}

export default async function SessionStoppedPage(props: StoppedProps) {
  const t = await getTranslations("live.stoppedPage");
  return (
    <I18nClientProvider namespaces={["live"]}>
      <Suspense fallback={<p role="status">{t("loading")}</p>}>
        <StoppedContent {...props} />
      </Suspense>
    </I18nClientProvider>
  );
}
