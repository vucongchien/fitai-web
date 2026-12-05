import { ConnectError } from "@connectrpc/connect";
import type { Metadata } from "next";
import { Suspense } from "react";

import { fetchAdminMemberCounts } from "@/features/admin/api/admin-user-service";
import { fetchCoachingModelUsage } from "@/features/admin/api/coaching-model-usage";
import { getOverviewUsage, OVERVIEW_USAGE_DAYS } from "@/features/admin/model/overview";
import { AdminOverview, AdminOverviewPending } from "@/features/admin/ui/admin-overview";

export const metadata: Metadata = { title: "Tổng quan Admin" };

export default function AdminPage() {
  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold text-[var(--color-text)] md:text-3xl">
        Tổng quan
      </h1>
      <Suspense fallback={<AdminOverviewPending />}>
        <OverviewData />
      </Suspense>
    </div>
  );
}

async function OverviewData() {
  const [members, coaching] = await Promise.allSettled([
    fetchAdminMemberCounts(),
    fetchCoachingModelUsage(OVERVIEW_USAGE_DAYS),
  ]);
  if (members.status === "rejected") {
    console.warn(
      "[admin-overview] Member counts unavailable",
      ConnectError.from(members.reason).code,
    );
  }
  if (coaching.status === "rejected") {
    console.warn(
      "[admin-overview] Coaching usage unavailable",
      ConnectError.from(coaching.reason).code,
    );
  }
  return (
    <AdminOverview
      members={members.status === "fulfilled" ? members.value : null}
      usage={
        coaching.status === "fulfilled" ? getOverviewUsage(coaching.value.rows, new Date()) : null
      }
    />
  );
}
