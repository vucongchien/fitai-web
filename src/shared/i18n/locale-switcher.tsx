"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/shared/lib/cn";

import { LOCALE_METADATA, SUPPORTED_LOCALES } from "./config";
import { useLocaleSwitch } from "./use-locale-switch";

/** Language list for the Settings page. */
export function LocaleSwitcher() {
  const t = useTranslations("common.language");
  const { current, isPending, select } = useLocaleSwitch();

  return (
    <fieldset
      disabled={isPending}
      aria-busy={isPending}
      className="rounded-2xl border border-neutral-200/90 bg-white shadow-2xs divide-y divide-neutral-200/80 overflow-hidden disabled:opacity-60"
    >
      <legend className="sr-only">{t("label")}</legend>
      {SUPPORTED_LOCALES.map((locale) => {
        const { nativeLabel } = LOCALE_METADATA[locale];
        const localName = t(`name.${locale}`);
        const selected = current === locale;
        return (
          <label
            key={locale}
            className="flex items-center justify-between gap-4 px-5 py-4 cursor-pointer select-none transition-colors hover:bg-neutral-50 has-[:focus-visible]:bg-neutral-50"
          >
            <span className="min-w-0">
              <span lang={locale} className="block text-[16px] font-bold text-neutral-800 truncate">
                {nativeLabel}
              </span>
              {localName !== nativeLabel && (
                <span className="block text-[13px] font-medium text-neutral-400 mt-0.5 truncate">
                  {localName}
                </span>
              )}
            </span>
            <input
              type="radio"
              name="locale"
              value={locale}
              checked={selected}
              onChange={() => select(locale)}
              className="sr-only"
            />
            <Check
              aria-hidden="true"
              className={cn(
                "h-5 w-5 shrink-0 stroke-[2.5] text-[var(--color-action)]",
                !selected && "invisible",
              )}
            />
          </label>
        );
      })}
    </fieldset>
  );
}
