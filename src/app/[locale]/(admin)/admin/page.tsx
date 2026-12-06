import { ConnectError } from "@connectrpc/connect";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { fetchAdminMemberCounts } from "@/features/admin/api/admin-user-service";
import {
  fetchCoachingModelUsage,
  fetchNutritionModelUsage,
} from "@/features/admin/api/model-usage";
import {
  getOverviewDailyUsage,
  getOverviewUsage,
  OVERVIEW_USAGE_DAYS,
} from "@/features/admin/model/overview";
import { AdminOverview, AdminOverviewPending } from "@/features/admin/ui/admin-overview";

export const metadata: Metadata = { title: "Tổng quan Admin" };

export default async function AdminPage() {
  const t = await getTranslations("common.admin.overview");
  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold text-[var(--color-text)] md:text-3xl">
        {t("title")}
      </h1>
      <Suspense fallback={<AdminOverviewPending />}>
        <OverviewData />
      </Suspense>
    </div>
  );
}

async function OverviewData() {
  const [members, coaching, nutrition] = await Promise.allSettled([
    fetchAdminMemberCounts(),
    fetchCoachingModelUsage(OVERVIEW_USAGE_DAYS),
    fetchNutritionModelUsage(OVERVIEW_USAGE_DAYS),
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
  if (nutrition.status === "rejected") {
    console.warn(
      "[admin-overview] Nutrition usage unavailable",
      ConnectError.from(nutrition.reason).code,
    );
  }
  const now = new Date();
  return (
    <AdminOverview
      members={members.status === "fulfilled" ? members.value : null}
      usage={coaching.status === "fulfilled" ? getOverviewUsage(coaching.value.rows, now) : null}
      nutritionUsage={
        nutrition.status === "fulfilled" ? getOverviewDailyUsage(nutrition.value.rows, now) : null
      }
    />
  );
}
