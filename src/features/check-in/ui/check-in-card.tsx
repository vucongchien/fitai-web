"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { checkInCopy } from "@/features/check-in/domain/check-in-copy";
import type { CheckInView } from "@/features/check-in/model/check-in.types";
import { respondToCheckInAction } from "@/features/check-in/server/check-in-actions";
import { toast } from "@/shared/ui/toast";

interface CheckInCardProps {
  checkIn: CheckInView;
  coachStyle: string;
}

function plural(n: number): string {
  return n === 1 ? "session" : "sessions";
}

export function CheckInCard({ checkIn, coachStyle }: CheckInCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dismissed, setDismissed] = useState(false);
  const { headline } = checkInCopy(checkIn.kind, coachStyle);

  const respond = (choice: "EASE" | "KEEP") => {
    startTransition(async () => {
      try {
        const res = await respondToCheckInAction(checkIn.id, choice);
        if (!res.success) {
          toast.error(res.message || "Could not save your answer. Please try again.");
          router.refresh();
          return;
        }
        if (choice === "EASE") {
          const eased = res.easedSessions ?? 0;
          if (eased > 0) {
            toast.success(`Lightened ${eased} upcoming ${plural(eased)}`, {
              action: { label: "View schedule →", onClick: () => router.push("/roadmap") },
            });
          } else {
            toast.success("Your plan is up to date.");
          }
        }
        setDismissed(true);
        router.refresh();
      } catch {
        toast.error("Could not save your answer. Please try again.");
      }
    });
  };

  if (dismissed) {
    return null;
  }

  return (
    <section aria-label="Coach check-in" className="relative space-y-3 rounded-2xl border p-4">
      <button
        aria-label="Dismiss"
        className="absolute right-3 top-3"
        disabled={isPending}
        onClick={() => respond("KEEP")}
        type="button"
      >
        <X aria-hidden="true" size={16} />
      </button>
      <p className="pr-6 font-medium">{headline}</p>
      <p className="text-sm">Missed: {checkIn.missedDates.join(", ")}</p>
      {checkIn.sessionsToEase > 0 && (
        <p className="text-sm">
          We&apos;ll lighten {checkIn.sessionsToEase} {plural(checkIn.sessionsToEase)} in the next 7
          days.
        </p>
      )}
      <div className="flex gap-2">
        <button
          className="rounded-xl bg-black px-4 py-2 text-white"
          disabled={isPending}
          onClick={() => respond("EASE")}
          type="button"
        >
          Ease me back in
        </button>
        <button
          className="rounded-xl border px-4 py-2"
          disabled={isPending}
          onClick={() => respond("KEEP")}
          type="button"
        >
          Keep my plan
        </button>
      </div>
      <p className="text-xs opacity-70">Your plan only changes if you agree.</p>
    </section>
  );
}
