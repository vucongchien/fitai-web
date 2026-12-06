"use client";

import { Building2, Megaphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { BrandEngagementStatsPanel } from "./brand-engagement-stats-panel";
import { BrandSponsoredPostsPanel } from "./brand-sponsored-posts-panel";

export function BrandPromotionsDashboard() {
  const t = useTranslations("common.adminRest");
  const [activeTab, setActiveTab] = useState<"brands" | "posts">("brands");
  const [selectedBrand, setSelectedBrand] = useState<{ id: string; name: string } | null>(null);

  const handleSelectBrandFromOverview = (brand: { id: string; name: string }) => {
    setSelectedBrand(brand);
    setActiveTab("posts");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[var(--color-text)] flex items-center gap-2 font-display">
            <Megaphone className="size-5 text-[var(--color-action)]" />
            <span>{t("brandSponsoredPosts")}</span>
          </h1>
          <p className="text-xs text-[var(--color-text-muted)] mt-1">
            {t("brandSponsoredSubtitle")}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("brands")}
          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeTab === "brands"
              ? "bg-[var(--color-action)] text-[var(--color-action-contrast)] shadow-xs"
              : "text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)]"
          }`}
        >
          <Building2 className="size-3.5" />
          <span>{t("brandOverview")}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("posts")}
          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeTab === "posts"
              ? "bg-[var(--color-action)] text-[var(--color-action-contrast)] shadow-xs"
              : "text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)]"
          }`}
        >
          <Megaphone className="size-3.5" />
          <span>{t("sponsoredPosts")}</span>
        </button>
      </div>

      {activeTab === "brands" ? (
        <BrandEngagementStatsPanel onSelectBrand={handleSelectBrandFromOverview} />
      ) : (
        <BrandSponsoredPostsPanel
          key={selectedBrand?.id ?? "all"}
          selectedBrand={selectedBrand}
          onSelectBrand={setSelectedBrand}
        />
      )}
    </div>
  );
}
