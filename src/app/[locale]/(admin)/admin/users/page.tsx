"use client";

import { Users } from "lucide-react";
import { useTranslations } from "next-intl";

import { AccountManagementView } from "@/features/admin/ui/account-management-view";

export default function AdminUsersPage() {
  const t = useTranslations("common.adminUsers");
  return (
    <AccountManagementView
      accountRole="user"
      title={t("membersTitle")}
      description="View member profiles, biological metrics, account status, and wallet balances."
      badgeLabel="Members"
      infoColumnHeader="Member Info"
      emptyTitle="No members found"
      emptyDescription="Try adjusting your search query or status filter."
      icon={Users}
    />
  );
}
