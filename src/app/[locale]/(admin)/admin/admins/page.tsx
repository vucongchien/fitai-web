"use client";

import { ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";

import { AccountManagementView } from "@/features/admin/ui/account-management-view";

export default function AdminStaffPage() {
  const t = useTranslations("common.adminUsers");
  return (
    <AccountManagementView
      accountRole="admin"
      title={t("adminsTitle")}
      description="View administrator accounts, control panel permissions, and security status."
      badgeLabel="Admins"
      infoColumnHeader="Admin Info"
      emptyTitle="No administrators found"
      emptyDescription="Try adjusting your search query or status filter."
      icon={ShieldCheck}
    />
  );
}
