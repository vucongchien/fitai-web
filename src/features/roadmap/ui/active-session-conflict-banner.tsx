"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { cancelActiveSessionAction } from "@/features/roadmap/server/cancel-active-session-action";

interface ActiveSessionConflictBannerProps {
  sessionId: string;
  planId: string;
  continueHref: string;
}

export function ActiveSessionConflictBanner({
  sessionId,
  continueHref,
}: ActiveSessionConflictBannerProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleCancel() {
    startTransition(async () => {
      const result = await cancelActiveSessionAction(sessionId);
      if (result.ok) {
        router.replace("/roadmap");
        return;
      }
      setError(result.message);
    });
  }

  return (
    <section
      role="alert"
      className="rounded-[var(--radius-card)] border border-[var(--color-border)] p-4"
    >
      <h2 className="text-base font-semibold">Bạn đang có một buổi tập chưa kết thúc</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={continueHref} className="btn-primary">
          Tiếp tục buổi đang mở
        </Link>
        <button type="button" onClick={handleCancel} disabled={isPending} className="btn-secondary">
          Hủy buổi đó
        </button>
      </div>
      {error ? (
        <p className="mt-3 text-sm text-[var(--color-danger)]" aria-live="polite">
          {error}
        </p>
      ) : null}
    </section>
  );
}
