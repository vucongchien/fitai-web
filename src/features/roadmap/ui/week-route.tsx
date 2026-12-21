"use client";

import { Check, ChevronRight, Moon, Play, SkipForward } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { cn } from "@/shared/lib/cn";
import type { SessionSummary } from "@/shared/roadmap/roadmap-page.types";
import { AdHocBadge } from "@/shared/ui/training/ad-hoc-badge";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

interface WeekRouteProps {
  morphNextSession?: boolean;
  sessions: SessionSummary[];
}

function StatusIcon({ status }: { status: SessionSummary["status"] }) {
  if (status === "complete") {
    return <Check aria-hidden="true" size={15} />;
  }
  if (status === "rest") {
    return <Moon aria-hidden="true" size={14} />;
  }
  if (status === "skipped" || status === "stopped") {
    return <SkipForward aria-hidden="true" size={14} />;
  }
  if (status === "next") {
    return <Play aria-hidden="true" size={14} />;
  }
  return <span aria-hidden="true" className="week-route__planned-dot" />;
}

export function WeekRoute({ sessions }: WeekRouteProps) {
  const t = useTranslations("workout");

  const statusLabel = {
    complete: t("weekRoute.status.complete"),
    next: t("weekRoute.status.next"),
    planned: t("weekRoute.status.planned"),
    rest: t("weekRoute.status.rest"),
    skipped: t("weekRoute.status.skipped"),
    stopped: t("weekRoute.status.stopped"),
  } as const;

  return (
    <ol className="week-route">
      {sessions.map((session) => {
        const content = (
          <>
            <span className="week-route__marker">
              <StatusIcon status={session.status} />
            </span>
            <div className="week-route__date">
              <strong>{session.day}</strong>
              <span>{session.date}</span>
            </div>
            <div className="week-route__session">
              <strong>
                {session.title}
                {session.isAdHoc && (
                  <span className="ml-2">
                    <AdHocBadge />
                  </span>
                )}
                {session.isRecovery && (
                  <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                    {t("weekRoute.recoveryBadge")}
                  </span>
                )}
              </strong>
              <span>
                {statusLabel[session.status]}
                {session.time && ` · ${session.time}`}
              </span>
              {session.isAdapted && !session.isRecovery && session.reasoning && (
                <p className="text-[11px] text-[var(--color-action)] mt-1 line-clamp-1 italic">
                  &ldquo;{session.reasoning}&rdquo;
                </p>
              )}
            </div>
            {session.status === "rest" ? null : (
              <ChevronRight aria-hidden="true" className="week-route__chevron" size={18} />
            )}
          </>
        );

        return (
          <li
            className={cn("week-route__item", `week-route__item--${session.status}`)}
            key={session.id}
          >
            {session.status === "rest" ? (
              <div className="week-route__row">{content}</div>
            ) : (
              <Link
                aria-label={t("weekRoute.viewSessionAria", { title: session.title })}
                className="week-route__row"
                href={`/roadmap/${session.id}`}
                transitionTypes={NAV_FORWARD}
              >
                {content}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
