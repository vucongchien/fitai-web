"use client";

import { ChefHat, Plus, Refrigerator, RotateCcw, Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, useTransition } from "react";

import type {
  PantryMealOption,
  PantryRecalibrateResult,
} from "@/features/nutrition/server/nutrition-actions";
import { recalibratePantryAction } from "@/features/nutrition/server/nutrition-actions";
import { LogMealButton } from "@/features/nutrition/ui/log-meal-button";
import { FormFeedback, invalidField } from "@/shared/ui/form-feedback";

const POPULAR_INGREDIENT_KEYS = [
  "chickenBreast",
  "chickenEggs",
  "leanBeef",
  "sweetPotato",
  "broccoli",
  "whiteRice",
  "oliveOil",
  "freshShrimp",
  "tofu",
] as const;

function isPantryOption(option: PantryMealOption, pantryIngs: string[]): boolean {
  if (pantryIngs.length === 0) return true;
  const text =
    `${option.mealName} ${option.description || ""} ${(option.recipeSteps || []).join(" ")}`.toLowerCase();
  return pantryIngs.some((ing) => {
    const trimmed = ing.trim().toLowerCase();
    if (!trimmed) return false;
    const words = trimmed.split(/\s+/).filter((w) => w.length >= 2);
    if (words.length === 0) return text.includes(trimmed);
    return words.some((word) => text.includes(word));
  });
}

export function PantryRecalibrateCard() {
  const t = useTranslations("nutrition");
  const popularIngredients = POPULAR_INGREDIENT_KEYS.map((key) =>
    t(`pantry.popularIngredients.${key}`),
  );
  const feedbackId = useId();
  const ingredientRef = useRef<HTMLInputElement>(null);
  const [missingIngredient, setMissingIngredient] = useState(false);
  const [ingredients, setIngredients] = useState<string[]>([
    t("pantry.popularIngredients.chickenBreast"),
    t("pantry.popularIngredients.broccoli"),
    t("pantry.popularIngredients.sweetPotato"),
  ]);
  const [inputVal, setInputVal] = useState("");
  const [isPending, startTransition] = useTransition();
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );

  const [generatedMenu, setGeneratedMenu] = useState<PantryRecalibrateResult["meals"] | null>(null);

  const handleAddIngredient = (name: string) => {
    const trimmed = name.trim();
    if (trimmed && !ingredients.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setIngredients((prev) => [...prev, trimmed]);
      setInputVal("");
      setMissingIngredient(false);
    }
  };

  const handleRemoveIngredient = (indexToRemove: number) => {
    setIngredients((prev) => prev.filter((_, idx) => idx !== indexToRemove));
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
      const res = await recalibratePantryAction(ingredients);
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
    const slots: ("breakfast" | "lunch" | "dinner" | "snack")[] = [
      "breakfast",
      "lunch",
      "dinner",
      "snack",
    ];
    const allRawItems: {
      option: PantryMealOption;
      slotKey: "breakfast" | "lunch" | "dinner" | "snack";
    }[] = [];

    for (const s of slots) {
      const opts = generatedMenu[s] || [];
      for (const opt of opts) {
        allRawItems.push({ option: opt, slotKey: s });
      }
    }

    const filteredItems = allRawItems.filter((item) => isPantryOption(item.option, ingredients));
    const itemsToDisplay = filteredItems.length > 0 ? filteredItems : allRawItems;

    const seenNames = new Set<string>();
    const uniqueDisplayItems: {
      option: PantryMealOption;
      slotKey: "breakfast" | "lunch" | "dinner" | "snack";
    }[] = [];
    for (const item of itemsToDisplay) {
      const nameKey = item.option.mealName.trim().toLowerCase();
      if (!seenNames.has(nameKey)) {
        seenNames.add(nameKey);
        uniqueDisplayItems.push(item);
      }
    }

    return (
      <section className="content-section">
        <div className="flex items-center justify-between flex-wrap gap-3 border-b border-[var(--color-border)] pb-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-[var(--radius-input)] bg-[var(--color-recovery-soft)] text-[var(--color-recovery)]">
                <ChefHat size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[var(--color-text)] flex items-center gap-2">
                  {t("pantry.recipesTitle")}
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-[var(--color-recovery)] text-[var(--color-action-contrast)] font-medium">
                    {t("pantry.aiGeneratedBadge")}
                  </span>
                </h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  {t("pantry.recipesSubtitle", { count: ingredients.length })}{" "}
                  <strong className="text-[var(--color-recovery)] font-semibold">
                    {ingredients.join(", ")}
                  </strong>
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetToInputMode}
            className="px-3.5 py-1.5 text-xs font-semibold text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-input)] transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={14} />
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
                      {hasSteps ? (
                        <span className="meal-recipe__count">
                          {t("detail.stepsCount", { count: option.recipeSteps!.length })}
                        </span>
                      ) : (
                        <span className="meal-recipe__count">{t("detail.quickPrep")}</span>
                      )}
                    </summary>
                    {hasSteps ? (
                      <ol className="meal-recipe__steps">
                        {option.recipeSteps!.map((step, sIdx) => (
                          <li key={`${option.mealName}-step-${sIdx}`}>
                            <span className="meal-recipe__step-num">{sIdx + 1}</span>
                            <span className="meal-recipe__step-text">{step}</span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <ol className="meal-recipe__steps">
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
                      </ol>
                    )}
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
          <div className="p-8 text-center text-xs text-[var(--color-text-dim)] italic bg-[var(--color-surface-subtle)] rounded-[var(--radius-card)] border border-dashed border-[var(--color-border)]">
            {t("pantry.noOptions")}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="content-section">
      <div className="content-section__header">
        <h2 className="flex items-center gap-2">
          <Refrigerator size={18} className="text-[var(--color-recovery)]" /> {t("pantry.title")}
        </h2>
        <p>{t("pantry.subtitle")}</p>
      </div>

      <div className="meal-choice space-y-4">
        <div>
          <span className="text-xs font-semibold text-[var(--color-text-dim)] uppercase tracking-wider block mb-2">
            {t("pantry.popularLabel")}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {popularIngredients.map((item) => {
              const isAdded = ingredients.some((ing) => ing.toLowerCase() === item.toLowerCase());
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => (isAdded ? null : handleAddIngredient(item))}
                  disabled={isAdded}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-all flex items-center gap-1 ${
                    isAdded
                      ? "bg-[var(--color-surface-subtle)] text-[var(--color-text-dim)] border-[var(--color-border)] cursor-default opacity-60"
                      : "bg-[var(--color-surface)] text-[var(--color-text)] border-[var(--color-border)] hover:border-[var(--color-action)] hover:text-[var(--color-action)] hover:bg-[var(--color-action-soft)]"
                  }`}
                >
                  {!isAdded && <Plus size={11} />}
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddIngredient(inputVal);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              ref={ingredientRef}
              {...invalidField(missingIngredient, feedbackId)}
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder={t("pantry.inputPlaceholder")}
              className="flex-1 px-3.5 py-2 text-sm bg-[var(--color-surface-subtle)] border border-[var(--color-border)] rounded-[var(--radius-input)] focus:outline-none focus:ring-2 focus:ring-[var(--color-action-soft)] focus:border-[var(--color-action)] transition-all placeholder:text-[var(--color-text-dim)] text-[var(--color-text)]"
            />
            <button
              type="submit"
              disabled={!inputVal.trim()}
              className="px-4 py-2 text-sm font-semibold bg-[var(--color-action)] text-[var(--color-action-contrast)] rounded-[var(--radius-input)] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={16} /> {t("pantry.addButton")}
            </button>
          </form>

          {ingredients.length > 0 ? (
            <div className="flex flex-wrap gap-2 p-3 bg-[var(--color-surface-subtle)] rounded-[var(--radius-input)] border border-[var(--color-border)] min-h-[44px] items-center">
              {ingredients.map((ing, index) => (
                <span
                  key={`${ing}-${index}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] text-xs font-medium rounded-[var(--radius-input)] shadow-2xs group hover:border-[var(--color-effort)]/40 hover:bg-[var(--color-effort-soft)] transition-all"
                >
                  <span>{ing}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveIngredient(index)}
                    className="text-[var(--color-text-muted)] group-hover:text-[var(--color-effort)] hover:scale-110 transition-all p-0.5 cursor-pointer"
                    title={t("pantry.removeTitle")}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <div className="p-3 text-center text-xs text-[var(--color-text-dim)] italic bg-[var(--color-surface-subtle)] rounded-[var(--radius-input)] border border-dashed border-[var(--color-border)]">
              {t("pantry.emptyIngredients")}
            </div>
          )}
        </div>

        <FormFeedback
          id={feedbackId}
          messages={[missingIngredient && "Add at least one ingredient."]}
        />

        {statusMsg ? (
          <div
            className={`p-3 rounded-[var(--radius-input)] text-xs font-medium flex items-center justify-between ${
              statusMsg.type === "success"
                ? "bg-[var(--color-recovery-soft)] text-[var(--color-recovery)] border border-[var(--color-recovery)]/30"
                : "bg-[var(--color-effort-soft)] text-[var(--color-effort)] border border-[var(--color-effort)]/30"
            }`}
          >
            <span>{statusMsg.text}</span>
            <button
              type="button"
              onClick={() => setStatusMsg(null)}
              className="p-1 hover:opacity-75 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        ) : null}

        <button
          type="button"
          onClick={handleSubmitRecalibrate}
          disabled={isPending || ingredients.length === 0}
          className="w-full py-2.5 px-4 bg-[var(--color-action)] hover:opacity-90 text-[var(--color-action-contrast)] font-semibold text-sm rounded-[var(--radius-input)] shadow-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {isPending ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>{t("pantry.recalibrating")}</span>
            </>
          ) : (
            <>
              <Sparkles size={16} />
              <span>{t("pantry.recalibrateCta", { count: ingredients.length })}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
