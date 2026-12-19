"use client";

import { Dumbbell, Plus, Scale, Utensils } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useState } from "react";

import type { QuickAction } from "@/features/home/model/home-page.types";

interface QuickActionsFabProps {
  actions: QuickAction[];
}

const iconMap = {
  dumbbell: Dumbbell,
  scale: Scale,
  utensils: Utensils,
  plus: Plus,
} as const;

export function QuickActionsFab({ actions }: QuickActionsFabProps) {
  const t = useTranslations("home.quickActions");
  const menuId = "quick-actions-menu";
  const [isOpen, setIsOpen] = useState(false);

  const toggleMenu = useCallback(() => setIsOpen((prev) => !prev), []);
  const closeMenu = useCallback(() => setIsOpen(false), []);

  return (
    <div className="home-fab-container">
      {/* Backdrop overlay when menu is open */}
      {isOpen && <div aria-hidden="true" className="home-fab-backdrop" onClick={closeMenu} />}

      {/* Floating Speed Dial Options Menu */}
      <div
        aria-label={t("menuAria")}
        className={`home-fab-menu ${isOpen ? "home-fab-menu--open" : ""}`}
        id={menuId}
        role="menu"
      >
        {actions.map((action) => {
          const Icon = iconMap[action.icon] ?? Dumbbell;
          return (
            <Link
              className="home-fab-option"
              href={action.href}
              key={action.id}
              onClick={closeMenu}
              role="menuitem"
            >
              <span className="home-fab-option__label">{action.label}</span>
              <span
                className={`home-fab-option__icon home-fab-option__icon--${action.colorVariant}`}
              >
                <Icon size={18} />
              </span>
            </Link>
          );
        })}
      </div>

      {/* Main Sticky Circular Action Button */}
      <button
        aria-controls={menuId}
        aria-expanded={isOpen}
        aria-label={isOpen ? t("closeAria") : t("openAria")}
        className={`home-fab-trigger ${isOpen ? "home-fab-trigger--active" : ""}`}
        onClick={toggleMenu}
        type="button"
      >
        <Plus className="home-fab-trigger__icon" size={22} />
        <span aria-hidden="true" className="home-fab-trigger__label">
          {t("label")}
        </span>
      </button>
    </div>
  );
}
