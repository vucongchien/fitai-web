"use client";

import { Activity, ArrowRight, CalendarRange, Gauge, Printer, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { CoachStatusCard } from "@/features/home/ui/coach-status-card";
import type { RoadmapPageData } from "@/features/roadmap/model/roadmap-page.types";
import { AIAdjustmentBanner } from "@/features/roadmap/ui/ai-adjustment-banner";
import { ExportRoadmapPdfDialog } from "@/features/roadmap/ui/export-roadmap-pdf-dialog";
import { WeekRoute } from "@/features/roadmap/ui/week-route";
import { ChallengeEntryCard } from "@/features/solo-match/ui/challenge-entry-card";
import { FeedbackState } from "@/shared/ui/feedback-state";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

interface RoadmapViewProps {
  data: RoadmapPageData;
}

function ContextIcon({ iconName }: { iconName: string }) {
  switch (iconName) {
    case "calendar-range": {
      return <CalendarRange aria-hidden="true" size={20} />;
    }
    case "gauge": {
      return <Gauge aria-hidden="true" size={20} />;
    }
    case "activity": {
      return <Activity aria-hidden="true" size={20} />;
    }
    default: {
      return <Sparkles aria-hidden="true" size={20} />;
    }
  }
}

export function RoadmapView({ data }: RoadmapViewProps) {
  const t = useTranslations("workout");
  const router = useRouter();
  const [exportOpen, setExportOpen] = useState(false);

  const handleRetry = () => {
    router.refresh();
  };

  if (data.error?.type === "NO_ROADMAP") {
    return (
      <div className="flex flex-col gap-6 mt-4">
        <CoachStatusCard
          from="/roadmap"
          generation={data.generation ?? null}
          hasActiveRoadmap={false}
          missingFields={data.missingFields ?? []}
        />
      </div>
    );
  }

  if (data.error) {
    return (
      <div className="flex flex-col gap-6 mt-4">
        <section className="content-section">
          <FeedbackState
            title={t("roadmap.serverErrorTitle")}
            description={t("roadmap.serverErrorDescription")}
            tone="error"
            actionLabel={t("roadmap.serverErrorAction")}
            onActionClick={handleRetry}
          />
        </section>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-6">
        <AIAdjustmentBanner />
        <ChallengeEntryCard />
        <section className="content-section">
          <div className="content-section__header">
            <div>
              <h2>
                {t("roadmap.weekLabel")} <span className="data-value">{data.activeWeek}</span>
              </h2>
              <p>{data.currentWeekDateRange}</p>
            </div>
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="ui-button ui-button--secondary ui-button--medium"
              aria-label={t("roadmap.exportPdfAria")}
            >
              <span className="ui-button__label">
                <Printer aria-hidden="true" size={16} />
                {t("roadmap.exportPdf")}
              </span>
            </button>
          </div>

          <WeekRoute sessions={data.currentWeekSessions} />

          <Link
            className="ui-button ui-button--secondary ui-button--medium roadmap-view__schedule"
            href="/schedule"
            transitionTypes={NAV_FORWARD}
          >
            <span className="ui-button__label">
              {t("roadmap.seeAllFourWeeks")}
              <ArrowRight aria-hidden="true" size={17} />
            </span>
          </Link>
        </section>

        <aside className="roadmap-context">
          {data.contextItems.map((item) => (
            <div className="roadmap-context__item" key={item.id}>
              <ContextIcon iconName={item.iconName} />
              <div>
                <strong>{item.title}</strong>
                <span>{item.description}</span>
              </div>
            </div>
          ))}
        </aside>
      </div>
      <ExportRoadmapPdfDialog data={data} open={exportOpen} onClose={() => setExportOpen(false)} />
    </>
  );
}
