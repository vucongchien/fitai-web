"use client";

import { BarChart3, Heart, Megaphone, MessageSquare } from "lucide-react";

import type { AdminSponsoredPostSummary } from "@/features/admin/api/admin-brand-stats-service";

export function SponsoredPostsSummaryCards({ summary }: { summary: AdminSponsoredPostSummary }) {
  const avgEngagement =
    summary.totalPosts > 0
      ? ((summary.totalReactions + summary.totalComments) / summary.totalPosts).toFixed(1)
      : "0.0";

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-card)] p-4 shadow-xs">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
          <span>Total Campaigns</span>
          <Megaphone className="size-3.5 text-[var(--color-action)]" />
        </div>
        <div className="mt-2 text-2xl font-bold text-[var(--color-text)] font-display">
          {summary.totalPosts.toLocaleString()}
        </div>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-card)] p-4 shadow-xs">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
          <span>Total Reactions</span>
          <Heart className="size-3.5 text-rose-500" />
        </div>
        <div className="mt-2 text-2xl font-bold text-[var(--color-text)] font-display">
          {summary.totalReactions.toLocaleString()}
        </div>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-card)] p-4 shadow-xs">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
          <span>Total Comments</span>
          <MessageSquare className="size-3.5 text-[var(--color-action)]" />
        </div>
        <div className="mt-2 text-2xl font-bold text-[var(--color-text)] font-display">
          {summary.totalComments.toLocaleString()}
        </div>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-card)] p-4 shadow-xs">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
          <span>Avg Engagement / Post</span>
          <BarChart3 className="size-3.5 text-emerald-500" />
        </div>
        <div className="mt-2 text-2xl font-bold text-[var(--color-text)] font-display">
          {avgEngagement}
        </div>
      </div>
    </div>
  );
}
