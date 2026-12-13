"use client";

import { PenLine, Refrigerator } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { TodayMenuState } from "@/features/nutrition/model/today-menu-state";
import { LogMealForm } from "@/features/nutrition/ui/log-meal-form";
import { PantryRecalibrateCard } from "@/features/nutrition/ui/pantry-recalibrate-card";
import { TodayMenuStatus } from "@/features/nutrition/ui/today-menu-status";
import type { MealSlot } from "@/shared/api/bff/aggregate/nutrition-daily";

interface MealActionWorkspaceProps {
  slot: MealSlot;
  slotLabel: string;
  menuState?: TodayMenuState;
  missingFields?: string[];
}

type ActionTab = "log" | "pantry";

export function MealActionWorkspace({
  slot,
  slotLabel,
  menuState = "ready",
  missingFields = [],
}: MealActionWorkspaceProps) {
  const t = useTranslations("nutrition");
  const [activeTab, setActiveTab] = useState<ActionTab>("log");

  return (
    <section className="meal-workspace">
      <div className="meal-workspace__tabs" role="tablist" aria-label={t("detail.customMealTitle")}>
        <button
          aria-selected={activeTab === "log"}
          className="meal-workspace__tab"
          data-active={activeTab === "log" || undefined}
          onClick={() => setActiveTab("log")}
          role="tab"
          type="button"
        >
          <PenLine size={15} aria-hidden="true" />
          <span>{t("detail.tabLogMeal")}</span>
        </button>

        <button
          aria-selected={activeTab === "pantry"}
          className="meal-workspace__tab"
          data-active={activeTab === "pantry" || undefined}
          onClick={() => setActiveTab("pantry")}
          role="tab"
          type="button"
        >
          <Refrigerator size={15} aria-hidden="true" />
          <span>{t("detail.tabCookPantry")}</span>
        </button>
      </div>

      <div className="meal-workspace__panel" role="tabpanel">
        {activeTab === "log" ? (
          <div className="space-y-3">
            <div className="meal-workspace__head">
              <h2>{t("detail.customMealTitle")}</h2>
              <p>{t("detail.customMealSubtitle")}</p>
            </div>
            <LogMealForm defaultOpen embedded slot={slot} slotLabel={slotLabel} />
          </div>
        ) : menuState !== "ready" ? (
          <TodayMenuStatus missingFields={missingFields} state={menuState} />
        ) : (
          <div className="space-y-3">
            <div className="meal-workspace__head">
              <h2>{t("pantry.title")}</h2>
            </div>
            <PantryRecalibrateCard embedded slot={slot} />
          </div>
        )}
      </div>
    </section>
  );
}
