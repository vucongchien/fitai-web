"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useCallback, useId, useRef, useState } from "react";

import { logMealAction } from "@/features/nutrition/server/nutrition-actions";
import type { LogMealState } from "@/features/nutrition/server/nutrition-actions";
import type { MealSlot } from "@/shared/api/bff/aggregate/nutrition-daily";
import { FormFeedback, invalidField } from "@/shared/ui/form-feedback";

interface LogMealFormProps {
  slot: MealSlot;
  slotLabel: string;
  defaultOpen?: boolean;
  embedded?: boolean;
}

const INITIAL: LogMealState = { status: "idle" };
const MACROS = [
  ["protein", "Protein"],
  ["carbs", "Carbs"],
  ["fat", "Fat"],
] as const;
type MealField = "mealName" | "calories" | (typeof MACROS)[number][0];

export function LogMealForm({
  slot,
  slotLabel,
  defaultOpen = false,
  embedded = false,
}: LogMealFormProps) {
  const t = useTranslations("nutrition");
  const nameRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(defaultOpen);
  const [macrosOpen, setMacrosOpen] = useState(false);
  const [validationError, setValidationError] = useState<{
    field: MealField;
    message: string;
  } | null>(null);
  const [state, formAction, pending] = useActionState(logMealAction, INITIAL);
  const formId = useId();

  const openForm = useCallback(() => {
    setOpen(true);
    requestAnimationFrame(() => nameRef.current?.focus());
  }, []);
  const closeForm = useCallback(() => setOpen(false), []);
  const showMacros = useCallback(() => setMacrosOpen(true), []);

  const handleSubmit = useCallback((e: React.FormEvent<HTMLFormElement>) => {
    const fields = e.currentTarget.elements;
    const numericFields = [["calories", "Calories"], ...MACROS] as const;
    const badNumber = numericFields.find(([name]) => {
      const input = fields.namedItem(name);
      return input instanceof HTMLInputElement && !input.validity.valid;
    });
    const error = !nameRef.current?.value.trim()
      ? { field: "mealName" as const, message: "Please enter a meal name" }
      : badNumber
        ? {
            field: badNumber[0],
            message:
              badNumber[0] === "calories"
                ? "Enter calories between 0 and 10,000."
                : `Enter a value of zero or more for ${badNumber[1].toLowerCase()}.`,
          }
        : null;
    setValidationError(error);
    if (error) {
      e.preventDefault();
      const input = fields.namedItem(error.field);
      if (input instanceof HTMLInputElement) {
        input.focus();
      }
    }
  }, []);

  // Collapse once the write has landed; the logged row above carries the confirmation.
  if (!open || (!embedded && state.status === "saved")) {
    return (
      <button className="log-open" onClick={openForm} type="button">
        <ChevronDown aria-hidden="true" size={16} />
        {t("logForm.openButton")}
      </button>
    );
  }

  const feedbackId = `${formId}-feedback`;
  const serverError = state.status === "error" ? state.message : null;
  function clearValidation(field: MealField) {
    setValidationError((current) => (current?.field === field ? null : current));
  }

  return (
    <form
      action={formAction}
      className={embedded ? "log-form log-form--embedded" : "log-form"}
      noValidate
      onSubmit={handleSubmit}
    >
      <input name="slot" type="hidden" value={slot} />
      <FormFeedback id={feedbackId} messages={[validationError?.message ?? serverError]} />

      <div className="log-form__field">
        <label htmlFor={`${formId}-name`}>{t("logForm.nameLabel")}</label>
        <input
          autoComplete="off"
          id={`${formId}-name`}
          name="mealName"
          ref={nameRef}
          placeholder={`Your own ${slotLabel.toLowerCase()}`}
          onChange={() => clearValidation("mealName")}
          type="text"
          {...invalidField(validationError?.field === "mealName", feedbackId)}
        />
      </div>

      <div className="log-form__field">
        <label htmlFor={`${formId}-calories`}>
          {t("logForm.caloriesLabel")} <span className="log-form__unit">(kcal)</span>
        </label>
        <input
          id={`${formId}-calories`}
          inputMode="numeric"
          min={0}
          max={10_000}
          step="any"
          name="calories"
          onChange={() => clearValidation("calories")}
          {...invalidField(validationError?.field === "calories", feedbackId)}
          placeholder="0"
          type="number"
        />
      </div>

      {macrosOpen ? (
        <div className="log-form__grid">
          {MACROS.map(([key, label]) => (
            <div className="log-form__field" key={key}>
              <label htmlFor={`${formId}-${key}`}>
                {label} <span className="log-form__unit">(g)</span>
              </label>
              <input
                id={`${formId}-${key}`}
                inputMode="numeric"
                min={0}
                name={key}
                step="any"
                onChange={() => clearValidation(key)}
                {...invalidField(validationError?.field === key, feedbackId)}
                placeholder="0"
                type="number"
              />
            </div>
          ))}
        </div>
      ) : (
        <button className="log-form__more" onClick={showMacros} type="button">
          {t("logForm.addMacros")}
        </button>
      )}

      <div className="log-form__actions">
        <button
          className="ui-button ui-button--primary ui-button--medium"
          disabled={pending}
          type="submit"
        >
          <span className="ui-button__label">
            {pending ? t("logForm.saving") : t("logForm.save")}
          </span>
        </button>
        {!embedded ? (
          <button
            className="ui-button ui-button--quiet ui-button--medium"
            disabled={pending}
            onClick={closeForm}
            type="button"
          >
            <span className="ui-button__label">{t("logForm.cancel")}</span>
          </button>
        ) : null}
      </div>
    </form>
  );
}
