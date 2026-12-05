import { getTranslations } from "next-intl/server";

import { AIAdjustmentBanner } from "@/features/roadmap/ui/ai-adjustment-banner";
import { WeekRoute } from "@/features/roadmap/ui/week-route";
import type { SchedulePageData } from "@/shared/roadmap/roadmap-page.types";

interface ScheduleViewProps {
  data: SchedulePageData;
}

export async function ScheduleView({ data }: ScheduleViewProps) {
  const t = await getTranslations("workout");

  const stateLabels = {
    active: t("schedule.state.active"),
    complete: t("schedule.state.complete"),
    planned: t("schedule.state.planned"),
  } as const;

  return (
    <div className="schedule-weeks">
      <AIAdjustmentBanner />
      {data.weeks.map((week) => (
        <section
          className="content-section schedule-week"
          data-state={week.state}
          key={week.number}
        >
          <div className="content-section__header">
            <h2>
              {t("schedule.weekLabel")} <span className="data-value">{week.number}</span> ·{" "}
              {week.label}
            </h2>
            <p>
              <span className="schedule-week__state">{stateLabels[week.state]}</span>
              {" · "}
              {week.dateRange}
            </p>
          </div>

          {week.sessions.length === 0 ? (
            <p className="schedule-week__empty">{t("schedule.emptyWeek")}</p>
          ) : (
            // Morphing is reserved for the active week, so only one shared name is mounted.
            <WeekRoute morphNextSession={week.state === "active"} sessions={week.sessions} />
          )}
        </section>
      ))}
    </div>
  );
}
