import { Check, ChefHat, Clock, Flame, Salad, Sparkles, Utensils } from "lucide-react";
import { createTranslator, type AbstractIntlMessages } from "next-intl";

import type { MealChoice, MealDetailPageData } from "@/features/nutrition/model/meal-detail.types";
import { LogMealButton } from "@/features/nutrition/ui/log-meal-button";
import { LogMealForm } from "@/features/nutrition/ui/log-meal-form";
import { PantryRecalibrateCard } from "@/features/nutrition/ui/pantry-recalibrate-card";
import type { MealIngredient } from "@/shared/api/bff/aggregate/nutrition-daily";
import type { AppLocale } from "@/shared/i18n/config";

interface MealDetailViewProps {
  data: MealDetailPageData;
  locale: AppLocale;
  messages: AbstractIntlMessages;
}

type NutritionTranslator = (key: string, values?: Record<string, string | number>) => string;

function IngredientsList({
  ingredients,
  t,
}: {
  ingredients: MealIngredient[];
  t: NutritionTranslator;
}) {
  if (!ingredients || ingredients.length === 0) {
    return null;
  }

  return (
    <div className="meal-ingredients" style={{ margin: "0.75rem 0" }}>
      <div
        style={{
          fontSize: "0.8rem",
          fontWeight: 600,
          color: "var(--color-text-muted)",
          marginBottom: "0.35rem",
          display: "flex",
          alignItems: "center",
          gap: "0.35rem",
        }}
      >
        <Salad size={13} aria-hidden="true" /> {t("detail.ingredientsTitle")}
      </div>
      <ul
        style={{
          listStyle: "none",
          padding: 0,
          margin: 0,
          display: "flex",
          flexWrap: "wrap",
          gap: "0.35rem",
        }}
      >
        {ingredients.map((ing, idx) => (
          <li
            key={`ing-${idx}`}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              fontSize: "0.8rem",
              padding: "0.2rem 0.5rem",
              borderRadius: "var(--radius-input)",
              backgroundColor: "var(--color-surface-subtle)",
              border: "1px solid var(--color-border)",
            }}
          >
            <span style={{ fontWeight: 500 }}>{ing.ingredientName}</span>
            <span className="data-value" style={{ fontWeight: 700, color: "var(--color-effort)" }}>
              {ing.grams}g
            </span>
            {ing.isSupplementary ? (
              <span style={{ fontSize: "0.65rem", opacity: 0.6 }}>{t("detail.optional")}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RecipeSteps({ id, steps, t }: { id: string; steps: string[]; t: NutritionTranslator }) {
  const hasSteps = steps && steps.length > 0;

  return (
    <details className="meal-recipe" open={hasSteps}>
      <summary className="meal-recipe__summary">
        <span className="meal-recipe__summary-title">
          <ChefHat size={14} aria-hidden="true" /> {t("detail.howToCook")}
        </span>
        {hasSteps ? (
          <span className="meal-recipe__count">
            {t("detail.stepsCount", { count: steps.length })}
          </span>
        ) : (
          <span className="meal-recipe__count">{t("detail.quickPrep")}</span>
        )}
      </summary>

      {hasSteps ? (
        <ol className="meal-recipe__steps">
          {steps.map((step, index) => (
            <li key={`${id}-step-${index}`}>
              <span className="meal-recipe__step-num">{index + 1}</span>
              <span className="meal-recipe__step-text">{step}</span>
            </li>
          ))}
        </ol>
      ) : (
        <ol className="meal-recipe__steps">
          <li>
            <span className="meal-recipe__step-num">1</span>
            <span className="meal-recipe__step-text">{t("detail.fallbackStep1")}</span>
          </li>
          <li>
            <span className="meal-recipe__step-num">2</span>
            <span className="meal-recipe__step-text">{t("detail.fallbackStep2")}</span>
          </li>
          <li>
            <span className="meal-recipe__step-num">3</span>
            <span className="meal-recipe__step-text">{t("detail.fallbackStep3")}</span>
          </li>
        </ol>
      )}
    </details>
  );
}

function MacroLine({ choice, t }: { choice: MealChoice; t: NutritionTranslator }) {
  return (
    <dl className="meal-macros">
      <div className="meal-macro meal-macro--calories">
        <dt>{t("macros.calories")}</dt>
        <dd className="data-value">{choice.calories.toLocaleString()} kcal</dd>
      </div>
      <div className="meal-macro meal-macro--protein">
        <dt>{t("macros.protein")}</dt>
        <dd className="data-value">{choice.protein} g</dd>
      </div>
      <div className="meal-macro meal-macro--carbs">
        <dt>{t("macros.carbs")}</dt>
        <dd className="data-value">{choice.carbs} g</dd>
      </div>
      <div className="meal-macro meal-macro--fat">
        <dt>{t("macros.fat")}</dt>
        <dd className="data-value">{choice.fat} g</dd>
      </div>
    </dl>
  );
}

export function MealDetailView({ data, locale, messages }: MealDetailViewProps) {
  const t = createTranslator({
    locale,
    messages: messages as AbstractIntlMessages,
    namespace: "nutrition",
  }) as NutritionTranslator;
  const logged = data.loggedMeals.length > 0;
  const localizedSlotLabel = t(`slots.${data.slot}`);

  return (
    <>
      {logged ? (
        <section className="meal-logged">
          <div className="meal-logged__header">
            <div className="meal-logged__header-title">
              <span aria-hidden="true" className="meal-logged__mark">
                <Check size={14} />
              </span>
              <span className="utility-label">{t("detail.loggedToday")}</span>
            </div>
            {data.loggedMeals.length > 1 ? (
              <span className="meal-logged__total-badge data-value">
                <Flame size={13} /> {t("detail.totalKcal", { calories: data.loggedCalories })}
              </span>
            ) : null}
          </div>

          <ul className="meal-logged__list">
            {data.loggedMeals.map((meal) => (
              <li key={meal.id} className="meal-logged__item">
                <div className="meal-logged__row">
                  <div className="meal-logged__meta">
                    {meal.time ? <span className="meal-logged__time">{meal.time}</span> : null}
                    <span className="meal-logged__name">{meal.name}</span>
                  </div>
                  <span className="meal-logged__calories">{meal.calories} kcal</span>
                </div>
                {meal.ingredients && meal.ingredients.length > 0 ? (
                  <IngredientsList ingredients={meal.ingredients} t={t} />
                ) : null}
                <RecipeSteps id={meal.id} steps={meal.recipeSteps} t={t} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <div className="meal-empty-card">
          <Utensils size={24} className="meal-empty-card__icon" />
          <p className="meal-empty">
            {t("detail.emptyBefore")}
            <strong>{localizedSlotLabel.toLowerCase()}</strong>
            {t("detail.emptyAfter")}
          </p>
        </div>
      )}

      {/* Only rendered when a suggestion remains after excluding what was already eaten. */}
      {data.choices.length > 0 ? (
        <section className="content-section">
          <div className="content-section__header">
            <h2 className="section-title--culinary">
              <Sparkles size={18} />{" "}
              {logged ? t("detail.otherOptions") : t("detail.chefSuggestions")}
            </h2>
            <p>
              <span className="data-value">{data.choices.length}</span>{" "}
              {data.choices.length === 1
                ? t("detail.suggestionSingular")
                : t("detail.suggestionPlural")}
            </p>
          </div>

          <ul className="meal-choices">
            {data.choices.map((choice) => (
              <li className="meal-choice" key={choice.id}>
                <div className="meal-choice__head">
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                    <h3>{choice.name}</h3>
                    {choice.scheduledTime ? (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.25rem",
                          fontSize: "0.75rem",
                          color: "var(--color-text-muted)",
                        }}
                      >
                        <Clock size={12} /> {t("detail.scheduled", { time: choice.scheduledTime })}
                      </span>
                    ) : null}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                    {choice.isNutiFoodProduct ? (
                      <span className="meal-choice__tier" data-tier="low">
                        NutiFood
                      </span>
                    ) : null}
                    {choice.priceTier ? (
                      <span className="meal-choice__tier" data-tier={choice.priceTier}>
                        {t(`detail.priceTier.${choice.priceTier}`)}
                      </span>
                    ) : null}
                  </div>
                </div>

                {choice.description ? (
                  <p className="meal-choice__description">{choice.description}</p>
                ) : null}

                <MacroLine choice={choice} t={t} />

                <IngredientsList ingredients={choice.ingredients} t={t} />

                <RecipeSteps id={choice.id} steps={choice.recipeSteps} t={t} />

                <LogMealButton
                  calories={choice.calories}
                  carbs={choice.carbs}
                  fat={choice.fat}
                  mealName={choice.rawName || choice.name}
                  protein={choice.protein}
                  slot={data.slot}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <PantryRecalibrateCard />

      <section className="content-section">
        <div className="content-section__header">
          <h2>{t("detail.customMealTitle")}</h2>
          <p>{t("detail.customMealSubtitle")}</p>
        </div>
        <LogMealForm slot={data.slot} slotLabel={localizedSlotLabel} />
      </section>
    </>
  );
}
