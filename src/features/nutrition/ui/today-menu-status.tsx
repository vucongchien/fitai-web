"use client";

import { ArrowRight, Loader2, Sparkles, UtensilsCrossed } from "lucide-react";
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
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (state === "ready") {
    return null;
  }

  if (state === "incomplete") {
    return (
      <StatusNotice
        icon={<Sparkles aria-hidden="true" size={18} />}
        title="Complete your profile"
        actions={
          <Link
            className="coach-status-card__cta"
            href={completeProfileHref("/nutrition")}
            transitionTypes={NAV_FORWARD}
          >
            <span>Complete profile</span>
            <ArrowRight aria-hidden="true" size={14} />
          </Link>
        }
      >
        <p>Add {formatMissingFields(missingFields)} to get your training plan and daily menu.</p>
      </StatusNotice>
    );
  }

  if (state === "preparing") {
    return (
      <StatusNotice
        icon={<Loader2 aria-hidden="true" className="coach-status-card__spinner" size={18} />}
        live
        title="Preparing your menu…"
      >
        <p>It usually takes under a minute.</p>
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
      title="No menu for today yet."
      actions={
        <button
          className="coach-status-card__cta"
          disabled={isPending}
          onClick={build}
          type="button"
        >
          Create today&rsquo;s menu
        </button>
      }
    >
      <p>Build it now from your profile.</p>
    </StatusNotice>
  );
}
