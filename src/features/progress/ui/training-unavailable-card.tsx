"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function TrainingUnavailableCard() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <section
      aria-label="Training progress unavailable"
      className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
    >
      <div>
        <h2 className="text-sm font-bold text-[var(--color-text)]">
          Training progress could not load
        </h2>
        <p className="text-xs text-neutral-600">Your workouts are safe. Try again in a moment.</p>
      </div>
      <button
        type="button"
        disabled={isPending}
        onClick={() => startTransition(() => router.refresh())}
        className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-text)] border border-neutral-200 hover:border-neutral-300 disabled:opacity-60 cursor-pointer"
      >
        <RefreshCw aria-hidden="true" className={isPending ? "animate-spin" : ""} size={14} />
        Retry
      </button>
    </section>
  );
}
