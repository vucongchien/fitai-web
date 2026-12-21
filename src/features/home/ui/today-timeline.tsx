"use client";

import { Apple, Check, ChevronRight, Dumbbell, Sparkles, Soup } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import type { TodayItemCategory, TodayTimelineItem } from "@/features/home/model/home-page.types";
import { cn } from "@/shared/lib/cn";
import { buttonVariants } from "@/shared/ui/button";
import { AdHocBadge } from "@/shared/ui/training/ad-hoc-badge";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

interface TodayTimelineProps {
  items: TodayTimelineItem[];
}

function EventIcon({
  category,
  isComplete,
}: {
  category: TodayItemCategory;
  isComplete?: boolean;
}) {
  if (isComplete) {
    return <Check aria-hidden="true" size={16} strokeWidth={2.5} />;
  }
  if (category === "workout") {
    return <Dumbbell aria-hidden="true" size={15} />;
  }
  if (category === "snack") {
    return <Apple aria-hidden="true" size={15} />;
  }
  return <Soup aria-hidden="true" size={15} />;
}

export function TodayTimeline({ items }: TodayTimelineProps) {
  const t = useTranslations("home.timeline");
  const tAdHoc = useTranslations("common.adHocSession");
  if (items.length === 0) {
    return (
      <div className="timeline-empty-card">
        <div className="timeline-empty-card__icon">
          <Sparkles size={20} />
        </div>
        <div>
          <h3>{t("restDayTitle")}</h3>
          <p>{t("restDayBody")}</p>
        </div>
        <div className="timeline-empty-card__actions">
          <Link
            className={buttonVariants({ variant: "primary", size: "medium" })}
            href="/roadmap"
            transitionTypes={NAV_FORWARD}
          >
            <span className="ui-button__label">{t("viewRoadmap")}</span>
          </Link>
          <Link
            className={buttonVariants({ variant: "secondary", size: "medium" })}
            href="/workouts/adhoc"
            transitionTypes={NAV_FORWARD}
          >
            <span className="ui-button__label">
              <Dumbbell size={15} />
              {t("startExtraWorkout")}
            </span>
          </Link>
        </div>
      </div>
    );
  }

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const parseMinutes = (tStr: string) => {
    const parts = tStr.split(":").map(Number);
    return (parts[0] || 0) * 60 + (parts[1] || 0);
  };

  const scheduled = items.filter((item) => item.time);
  const startMins = scheduled.length > 0 ? parseMinutes(scheduled[0].time) : 0;
  const endMins =
    scheduled.length > 1 ? parseMinutes(scheduled[scheduled.length - 1].time) : startMins + 60;

  let progressPercent = 0;
  if (endMins > startMins) {
    progressPercent = Math.min(
      100,
      Math.max(0, ((currentMinutes - startMins) / (endMins - startMins)) * 100),
    );
  } else if (currentMinutes >= startMins) {
    progressPercent = 100;
  }

  return (
    <ol className="week-route">
      <div
        className="week-route__progress-line"
        style={{ height: `calc((100% - 3.6rem) * ${progressPercent / 100})` }}
      />
      {items.map((item) => {
        const itemMins = parseMinutes(item.time);
        const isPassedTime = Boolean(item.time) && itemMins <= currentMinutes;

        const effectiveStatus =
          item.status === "complete"
            ? "complete"
            : item.status === "next"
              ? "next"
              : isPassedTime
                ? "passed-time"
                : "planned";

        const content = (
          <>
            <span className="week-route__marker">
              <EventIcon category={item.category} isComplete={item.status === "complete"} />
            </span>
            <div className="week-route__date">
              <strong>{item.time}</strong>
            </div>
            <div className="week-route__session">
              <div className="flex flex-wrap items-center gap-2">
                <h3>{item.title}</h3>
                {item.isAdHoc ? <AdHocBadge /> : null}
                {item.status === "next" ? (
                  <span className="timeline-next-badge">{t("nextUp")}</span>
                ) : null}
                {effectiveStatus === "passed-time" ? (
                  <span className="week-route__missed">
                    {item.category === "workout" ? t("notDone") : t("notLogged")}
                  </span>
                ) : null}
              </div>
              <span>{item.isAdHoc ? tAdHoc("description") : item.subtitle}</span>
            </div>
            <ChevronRight aria-hidden="true" className="week-route__chevron" size={18} />
          </>
        );

        return (
          <li
            className={cn("week-route__item", `week-route__item--${effectiveStatus}`)}
            key={item.id}
          >
            {item.href ? (
              <Link
                aria-label={
                  item.category === "workout"
                    ? t("beginSession")
                    : t("viewItem", { title: item.title })
                }
                className="week-route__row"
                href={item.href}
                transitionTypes={NAV_FORWARD}
              >
                {content}
              </Link>
            ) : (
              <div className="week-route__row">{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
