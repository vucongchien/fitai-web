"use client";

import { ArrowRight, Loader2, Sparkles, UtensilsCrossed } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { StatusNotice } from "@/features/home/ui/coach-status-card";
import type { TodayMenuState } from "@/features/nutrition/model/today-menu-state";
import { generateTodayMenuAction } from "@/features/nutrition/server/nutrition-actions";
import { completeProfileHref, formatMissingFields } from "@/features/profile/model/missing-fields";
import { toast } from "@/shared/ui/toast";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

/** Says why today's menu is not shown yet, and how to get it. */
export function TodayMenuStatus({
  state,
  missingFields,
}: {
  state: TodayMenuState;
  missingFields: string[];
}) {
  const t = useTranslations("nutrition");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (state === "ready") {
    return null;
  }

  if (state === "incomplete") {
    return (
      <StatusNotice
        icon={<Sparkles aria-hidden="true" size={18} />}
        title={t("menuStatus.incompleteTitle")}
        actions={
          <Link
            className="coach-status-card__cta"
            href={completeProfileHref("/nutrition")}
            transitionTypes={NAV_FORWARD}
          >
            <span>{t("menuStatus.incompleteCta")}</span>
            <ArrowRight aria-hidden="true" size={14} />
          </Link>
        }
      >
        <p>{t("menuStatus.incompleteBody", { fields: formatMissingFields(missingFields) })}</p>
      </StatusNotice>
    );
  }

  if (state === "preparing") {
    return (
      <StatusNotice
        icon={<Loader2 aria-hidden="true" className="coach-status-card__spinner" size={18} />}
        live
        title={t("menuStatus.preparingTitle")}
      >
        <p>{t("menuStatus.preparingBody")}</p>
      </StatusNotice>
    );
  }

  const build = () =>
    startTransition(async () => {
      const res = await generateTodayMenuAction();
      if (res.ok) {
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });

  return (
    <StatusNotice
      icon={<UtensilsCrossed aria-hidden="true" size={18} />}
      title={t("menuStatus.emptyTitle")}
      actions={
        <button
          className="coach-status-card__cta"
          disabled={isPending}
          onClick={build}
          type="button"
        >
          {t("menuStatus.emptyCta")}
        </button>
      }
    >
      <p>{t("menuStatus.emptyBody")}</p>
    </StatusNotice>
  );
}
