"use client";

import { Loader2, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

export function PartnerLogoutButton() {
  const t = useTranslations("common.partnerDashboard");
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const logout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/partner/login");
      router.refresh();
    }
  };

  return (
    <button
      className="inline-flex items-center gap-1.5 rounded-[var(--radius-input)] border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] disabled:opacity-60"
      disabled={isLoggingOut}
      onClick={logout}
      type="button"
    >
      {isLoggingOut ? (
        <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
      ) : (
        <LogOut aria-hidden="true" className="size-3.5" />
      )}
      {t("logOut")}
    </button>
  );
}
