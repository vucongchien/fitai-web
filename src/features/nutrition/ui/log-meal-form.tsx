"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useCallback, useId, useRef, useState } from "react";

import { logMealAction } from "@/features/nutrition/server/nutrition-actions";
import type { LogMealState } from "@/features/nutrition/server/nutrition-actions";
import type { MealSlot } from "@/shared/api/bff/aggregate/nutrition-daily";
import { toast } from "@/shared/ui/toast";

interface LogMealFormProps {
  slot: MealSlot;
  slotLabel: string;
}

const INITIAL: LogMealState = { status: "idle" };

export function LogMealForm({ slot, slotLabel }: LogMealFormProps) {
  const t = useTranslations("nutrition");
  const nameRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [macrosOpen, setMacrosOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState(logMealAction, INITIAL);
  const formId = useId();

  const openForm = useCallback(() => {
    setOpen(true);
    requestAnimationFrame(() => nameRef.current?.focus());
  }, []);
  const closeForm = useCallback(() => setOpen(false), []);
  const showMacros = useCallback(() => setMacrosOpen(true), []);

  const handleSubmit = useCallback(
    (e: React.FormEvent<HTMLFormElement>) => {
      const mealName = nameRef.current?.value.trim();
      if (mealName) {
        setValidationError(null);
      } else {
        e.preventDefault();
        const message = t("logForm.nameRequired");
        setValidationError(message);
        toast.error(message);
        nameRef.current?.focus();
      }
    },
    [t],
  );

  // Collapse once the write has landed; the logged row above carries the confirmation.
  if (!open || state.status === "saved") {
    return (
      <button className="log-open" onClick={openForm} type="button">
        <ChevronDown aria-hidden="true" size={16} />
        {t("logForm.openButton")}
      </button>
    );
  }

  return (
    <form action={formAction} className="log-form" noValidate onSubmit={handleSubmit}>
      <input name="slot" type="hidden" value={slot} />

      <div className="log-form__field">
        <label htmlFor={`${formId}-name`}>{t("logForm.nameLabel")}</label>
        <input
          autoComplete="off"
          id={`${formId}-name`}
          name="mealName"
          ref={nameRef}
          placeholder={t("logForm.namePlaceholder", { slot: slotLabel.toLowerCase() })}
          onChange={() => {
            if (validationError) {
              setValidationError(null);
            }
          }}
          type="text"
          className={validationError ? "log-form__input--error" : undefined}
        />
        {validationError ? (
          <p className="log-form__field-error" role="alert">
            {validationError}
          </p>
        ) : null}
      </div>

      <div className="log-form__field">
        <label htmlFor={`${formId}-calories`}>
          {t("logForm.caloriesLabel")} <span className="log-form__unit">(kcal)</span>
        </label>
        <input
          id={`${formId}-calories`}
          inputMode="numeric"
          min={0}
          name="calories"
          onInvalid={(e) => e.preventDefault()}
          placeholder="0"
          type="number"
        />
      </div>

      {macrosOpen ? (
        <div className="log-form__grid">
          {(
            [
              ["protein", t("macros.protein")],
              ["carbs", t("macros.carbs")],
              ["fat", t("macros.fat")],
            ] as const
          ).map(([key, label]) => (
            <div className="log-form__field" key={key}>
              <label htmlFor={`${formId}-${key}`}>
                {label} <span className="log-form__unit">(g)</span>
              </label>
              <input
                id={`${formId}-${key}`}
                inputMode="numeric"
                min={0}
                name={key}
                onInvalid={(e) => e.preventDefault()}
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

      {state.status === "error" ? (
        <p className="log-form__error" role="alert">
          {state.message}
        </p>
      ) : null}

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
        <button
          className="ui-button ui-button--quiet ui-button--medium"
          disabled={pending}
          onClick={closeForm}
          type="button"
        >
          <span className="ui-button__label">{t("logForm.cancel")}</span>
        </button>
      </div>
    </form>
  );
}
