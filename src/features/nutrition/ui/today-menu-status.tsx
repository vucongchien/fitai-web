"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import type { TodayMenuState } from "@/features/nutrition/model/today-menu-state";
import { generateTodayMenuAction } from "@/features/nutrition/server/nutrition-actions";
import { completeProfileHref, formatMissingFields } from "@/features/profile/model/missing-fields";
import { Button, buttonVariants } from "@/shared/ui/button";
import { toast } from "@/shared/ui/toast";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

/** Says why today's menu is not shown yet, and how to get it. */
export function TodayMenuStatus({
  state,
  missingForMenu,
}: {
  state: TodayMenuState;
  missingForMenu: string[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (state === "ready") {
    return null;
  }

  if (state === "incomplete") {
    return (
      <div className="coach-status-card">
        <h3>Get your daily menu</h3>
        <p>Add {formatMissingFields(missingForMenu)} so FITAI can work out your calories.</p>
        <div className="coach-status-card__actions">
          <Link
            className={buttonVariants({ variant: "primary", size: "medium" })}
            href={completeProfileHref("/nutrition")}
            transitionTypes={NAV_FORWARD}
          >
            Complete profile
          </Link>
        </div>
      </div>
    );
  }

  if (state === "preparing") {
    return (
      <div className="coach-status-card" role="status" aria-live="polite">
        <h3>Preparing your menu…</h3>
        <p>It usually takes under a minute.</p>
      </div>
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
    <div className="coach-status-card">
      <h3>No menu for today yet.</h3>
      <p>Build it now from your profile.</p>
      <div className="coach-status-card__actions">
        <Button loading={isPending} onClick={build} size="medium" variant="primary">
          Create today&rsquo;s menu
        </Button>
      </div>
    </div>
  );
}
