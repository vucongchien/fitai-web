"use client";

import {
  Bean,
  Beef,
  Carrot,
  Check,
  ChefHat,
  Droplets,
  Drumstick,
  Egg,
  Plus,
  Refrigerator,
  RotateCcw,
  Salad,
  Search,
  Shrimp,
  Sparkles,
  Utensils,
  Wheat,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, useTransition } from "react";

import type {
  PantryMealOption,
  PantryRecalibrateResult,
} from "@/features/nutrition/server/nutrition-actions";
import { recalibratePantryAction } from "@/features/nutrition/server/nutrition-actions";
import { LogMealButton } from "@/features/nutrition/ui/log-meal-button";
import type { MealSlot } from "@/shared/api/bff/aggregate/nutrition-daily";
import { FormFeedback, invalidField } from "@/shared/ui/form-feedback";

type IngredientTone = "protein" | "carbs" | "greens" | "custom";

interface PopularIngredientMeta {
  key:
    | "chickenEggs"
    | "chickenBreast"
    | "leanBeef"
    | "freshShrimp"
    | "tofu"
    | "sweetPotato"
    | "whiteRice"
    | "broccoli"
    | "oliveOil";
  Icon: LucideIcon;
  tone: IngredientTone;
}

const POPULAR_INGREDIENTS: readonly PopularIngredientMeta[] = [
  { key: "chickenEggs", Icon: Egg, tone: "protein" },
  { key: "chickenBreast", Icon: Drumstick, tone: "protein" },
  { key: "leanBeef", Icon: Beef, tone: "protein" },
  { key: "freshShrimp", Icon: Shrimp, tone: "protein" },
  { key: "tofu", Icon: Bean, tone: "protein" },
  { key: "sweetPotato", Icon: Carrot, tone: "carbs" },
  { key: "whiteRice", Icon: Wheat, tone: "carbs" },
  { key: "broccoli", Icon: Salad, tone: "greens" },
  { key: "oliveOil", Icon: Droplets, tone: "greens" },
];

interface PantryRecalibrateCardProps {
  slot?: MealSlot;
  embedded?: boolean;
}

function isPantryOption(option: PantryMealOption, pantryIngs: string[]): boolean {
  if (pantryIngs.length === 0) {
    return true;
  }
  const text =
    `${option.mealName} ${option.description || ""} ${(option.recipeSteps || []).join(" ")}`.toLowerCase();
  return pantryIngs.some((ing) => {
    const trimmed = ing.trim().toLowerCase();
    if (!trimmed) {
      return false;
    }
    const words = trimmed.split(/\s+/).filter((w) => w.length >= 2);
    if (words.length === 0) {
      return text.includes(trimmed);
    }
    return words.some((word) => text.includes(word));
  });
}

export function PantryRecalibrateCard({ slot, embedded = false }: PantryRecalibrateCardProps) {
  const t = useTranslations("nutrition");
  const popularItems = POPULAR_INGREDIENTS.map((meta) => ({
    ...meta,
    label: t(`pantry.popularIngredients.${meta.key}`),
  }));
  const metaByLower = new Map(popularItems.map((item) => [item.label.toLowerCase(), item]));

  const feedbackId = useId();
  const ingredientRef = useRef<HTMLInputElement>(null);
  const [missingIngredient, setMissingIngredient] = useState(false);
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [inputVal, setInputVal] = useState("");
  const [isPending, startTransition] = useTransition();
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );
  const [generatedMenu, setGeneratedMenu] = useState<PantryRecalibrateResult["meals"] | null>(null);

  const normalizedQuery = inputVal.trim().toLowerCase();
  const visiblePopular = normalizedQuery
    ? popularItems.filter((item) => item.label.toLowerCase().includes(normalizedQuery))
    : popularItems;

  const handleTogglePopular = (name: string) => {
    setMissingIngredient(false);
    setStatusMsg(null);
    setIngredients((prev) =>
      prev.some((item) => item.toLowerCase() === name.toLowerCase())
        ? prev.filter((item) => item.toLowerCase() !== name.toLowerCase())
        : [...prev, name],
    );
  };

  const handleAddIngredient = (name: string) => {
    const trimmed = name.trim();
    if (trimmed && !ingredients.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setIngredients((prev) => [...prev, trimmed]);
      setInputVal("");
      setMissingIngredient(false);
      setStatusMsg(null);
    }
  };

  const handleRemoveByName = (name: string) => {
    setIngredients((prev) => prev.filter((item) => item.toLowerCase() !== name.toLowerCase()));
  };

  const handleSubmitRecalibrate = () => {
    if (ingredients.length === 0) {
      setStatusMsg(null);
      setMissingIngredient(true);
      ingredientRef.current?.focus();
      return;
    }

    setStatusMsg(null);
    startTransition(async () => {
      const res = await recalibratePantryAction(ingredients, slot);
      if (res.success) {
        setStatusMsg({
          type: "success",
          text: t("pantry.successMessage"),
        });
        if (res.meals) {
          setGeneratedMenu(res.meals);
        }
      } else {
        setStatusMsg({
          type: "error",
          text: res.message || t("pantry.errorFallback"),
        });
      }
    });
  };

  const handleResetToInputMode = () => {
    setGeneratedMenu(null);
    setStatusMsg(null);
  };

  const getPriceTierLabel = (tier?: string) => {
    const tierKey = tier ? tier.toLowerCase() : "medium";
    if (tierKey === "low" || tierKey === "medium" || tierKey === "high") {
      return t(`pantry.priceTierUpper.${tierKey}`);
    }
    return t("pantry.priceTierUpper.medium");
  };

  if (generatedMenu) {
    const targetSlots: MealSlot[] = slot ? [slot] : ["breakfast", "lunch", "dinner", "snack"];
    const allRawItems: { option: PantryMealOption; slotKey: MealSlot }[] = [];

    for (const s of targetSlots) {
      const opts = generatedMenu[s] || [];
      for (const opt of opts) {
        allRawItems.push({ option: opt, slotKey: s });
      }
    }

    const filteredItems = allRawItems.filter((item) => isPantryOption(item.option, ingredients));
    const itemsToDisplay = filteredItems.length > 0 ? filteredItems : allRawItems;

    const seenNames = new Set<string>();
    const uniqueDisplayItems: { option: PantryMealOption; slotKey: MealSlot }[] = [];
    for (const item of itemsToDisplay) {
      const nameKey = item.option.mealName.trim().toLowerCase();
      if (!seenNames.has(nameKey)) {
        seenNames.add(nameKey);
        uniqueDisplayItems.push(item);
      }
    }

    return (
      <div className={embedded ? "space-y-4" : "content-section"}>
        <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-[var(--radius-input)] bg-[var(--color-recovery-soft)] text-[var(--color-recovery)]">
              <ChefHat size={18} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--color-text)] flex items-center gap-2">
                {t("pantry.recipesTitle")}
                <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--color-recovery-soft)] text-[var(--color-recovery)] font-semibold">
                  {t("pantry.aiGeneratedBadge")}
                </span>
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                {t("pantry.recipesSubtitle", { count: ingredients.length })}{" "}
                <strong className="text-[var(--color-text)] font-medium">
                  {ingredients.join(", ")}
                </strong>
              </p>
            </div>
          </div>

          <button type="button" onClick={handleResetToInputMode} className="pantry-secondary-btn">
            <RotateCcw size={13} aria-hidden="true" />
            {t("pantry.changeIngredients")}
          </button>
        </div>

        {uniqueDisplayItems.length > 0 ? (
          <ul className="meal-choices">
            {uniqueDisplayItems.map(({ option, slotKey }, index: number) => {
              const hasSteps = option.recipeSteps && option.recipeSteps.length > 0;
              const tierKey = option.priceTier ? option.priceTier.toLowerCase() : "medium";
              const tierLabel = getPriceTierLabel(option.priceTier);

              return (
                <li className="meal-choice" key={`${option.mealName}-${index}`}>
                  <div className="meal-choice__head">
                    <h3>{option.mealName}</h3>
                    <span className="meal-choice__tier" data-tier={tierKey}>
                      {tierLabel}
                    </span>
                  </div>

                  {option.description ? (
                    <p className="meal-choice__description">{option.description}</p>
                  ) : null}

                  <dl className="meal-macros">
                    <div className="meal-macro meal-macro--calories">
                      <dt>{t("macros.calories").toUpperCase()}</dt>
                      <dd className="data-value">{option.calories} kcal</dd>
                    </div>
                    <div className="meal-macro meal-macro--protein">
                      <dt>{t("macros.protein").toUpperCase()}</dt>
                      <dd className="data-value">{option.protein} g</dd>
                    </div>
                    <div className="meal-macro meal-macro--carbs">
                      <dt>{t("macros.carbs").toUpperCase()}</dt>
                      <dd className="data-value">{option.carbs} g</dd>
                    </div>
                    <div className="meal-macro meal-macro--fat">
                      <dt>{t("macros.fat").toUpperCase()}</dt>
                      <dd className="data-value">{option.fat} g</dd>
                    </div>
                  </dl>

                  <details className="meal-recipe" open={Boolean(hasSteps)}>
                    <summary className="meal-recipe__summary">
                      <span className="meal-recipe__summary-title">
                        <ChefHat size={14} aria-hidden="true" /> {t("detail.howToCook")}
                      </span>
                      <span className="meal-recipe__count">
                        {hasSteps
                          ? t("detail.stepsCount", { count: option.recipeSteps!.length })
                          : t("detail.quickPrep")}
                      </span>
                    </summary>
                    <ol className="meal-recipe__steps">
                      {hasSteps ? (
                        option.recipeSteps!.map((step, sIdx) => (
                          <li key={`${option.mealName}-step-${sIdx}`}>
                            <span className="meal-recipe__step-num">{sIdx + 1}</span>
                            <span className="meal-recipe__step-text">{step}</span>
                          </li>
                        ))
                      ) : (
                        <>
                          <li>
                            <span className="meal-recipe__step-num">1</span>
                            <span className="meal-recipe__step-text">
                              {t("detail.fallbackStep1")}
                            </span>
                          </li>
                          <li>
                            <span className="meal-recipe__step-num">2</span>
                            <span className="meal-recipe__step-text">
                              {t("detail.fallbackStep2")}
                            </span>
                          </li>
                          <li>
                            <span className="meal-recipe__step-num">3</span>
                            <span className="meal-recipe__step-text">
                              {t("detail.fallbackStep3")}
                            </span>
                          </li>
                        </>
                      )}
                    </ol>
                  </details>

                  <LogMealButton
                    calories={option.calories}
                    carbs={option.carbs}
                    fat={option.fat}
                    mealName={option.mealName}
                    protein={option.protein}
                    slot={slotKey}
                  />
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="p-6 text-center text-xs text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] rounded-[var(--radius-input)] border border-[var(--color-border)]">
            {t("pantry.noOptions")}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={embedded ? "space-y-4" : "content-section space-y-4"}>
      {!embedded ? (
        <div className="content-section__header">
          <h2 className="flex items-center gap-2">
            <Refrigerator size={18} className="text-[var(--color-recovery)]" aria-hidden="true" />
            {t("pantry.title")}
          </h2>
          <p>{t("pantry.subtitle")}</p>
        </div>
      ) : (
        <p className="text-sm text-[var(--color-text-muted)]">{t("pantry.subtitle")}</p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAddIngredient(inputVal);
        }}
        className="pantry-input-row"
      >
        <div className="pantry-input-wrap">
          <Search aria-hidden="true" className="pantry-input-icon" size={16} />
          <input
            aria-label={t("pantry.inputPlaceholder")}
            className="pantry-input"
            type="text"
            ref={ingredientRef}
            {...invalidField(missingIngredient, feedbackId)}
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder={t("pantry.inputPlaceholder")}
          />
        </div>
        <button className="pantry-add-btn" disabled={!inputVal.trim()} type="submit">
          <Plus size={15} aria-hidden="true" />
          <span>{t("pantry.addButton")}</span>
        </button>
      </form>

      {ingredients.length > 0 ? (
        <div className="pantry-selected-list" aria-label={t("pantry.title")}>
          {ingredients.map((ing) => {
            const meta = metaByLower.get(ing.toLowerCase());
            const ItemIcon = meta ? meta.Icon : Utensils;
            const tone: IngredientTone = meta ? meta.tone : "custom";
            return (
              <button
                aria-label={`${t("pantry.removeTitle")}: ${ing}`}
                className="pantry-selected-chip"
                key={`sel-${ing}`}
                onClick={() => handleRemoveByName(ing)}
                type="button"
              >
                <span aria-hidden="true" className="pantry-selected-chip__icon" data-tone={tone}>
                  <ItemIcon size={13} strokeWidth={2} />
                </span>
                <span>{ing}</span>
                <X aria-hidden="true" className="pantry-selected-chip__x" size={13} />
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="pantry-scroll-box">
        <div className="pantry-scroll-list" role="group" aria-label={t("pantry.popularLabel")}>
          {visiblePopular.length > 0 ? (
            visiblePopular.map(({ key, label, Icon, tone }) => {
              const isSelected = ingredients.some(
                (ing) => ing.toLowerCase() === label.toLowerCase(),
              );
              return (
                <button
                  aria-pressed={isSelected}
                  className="pantry-row"
                  data-selected={isSelected || undefined}
                  key={key}
                  onClick={() => handleTogglePopular(label)}
                  type="button"
                >
                  <span aria-hidden="true" className="pantry-row__icon" data-tone={tone}>
                    <Icon size={17} strokeWidth={2} />
                  </span>
                  <span className="pantry-row__label">{label}</span>
                  <span aria-hidden="true" className="pantry-row__check">
                    {isSelected ? <Check size={13} strokeWidth={2.75} /> : <Plus size={13} />}
                  </span>
                </button>
              );
            })
          ) : (
            <p className="pantry-scroll-empty">{t("pantry.inputPlaceholder")}</p>
          )}
        </div>
      </div>

      <FormFeedback
        id={feedbackId}
        messages={[missingIngredient && "Add at least one ingredient."]}
      />

      {statusMsg ? (
        <div
          className={
            statusMsg.type === "success"
              ? "pantry-banner pantry-banner--success"
              : "pantry-banner pantry-banner--error"
          }
          role={statusMsg.type === "error" ? "alert" : "status"}
        >
          <span>{statusMsg.text}</span>
          <button
            aria-label={t("logForm.cancel")}
            className="pantry-banner__close"
            onClick={() => setStatusMsg(null)}
            type="button"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <button
        className="pantry-submit-btn"
        disabled={isPending || ingredients.length === 0}
        onClick={handleSubmitRecalibrate}
        type="button"
      >
        {isPending ? (
          <>
            <span className="pantry-spinner" aria-hidden="true" />
            <span>{t("pantry.recalibrating")}</span>
          </>
        ) : (
          <>
            <Sparkles size={16} aria-hidden="true" />
            <span>{t("pantry.recalibrateCta", { count: ingredients.length })}</span>
          </>
        )}
      </button>
    </div>
  );
}
