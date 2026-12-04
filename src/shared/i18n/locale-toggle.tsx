"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/shared/lib/cn";

import { LOCALE_METADATA, LOCALE_SWITCHING_ENABLED, SUPPORTED_LOCALES } from "./config";
import { useLocaleSwitch } from "./use-locale-switch";

interface LocaleToggleProps {
  className?: string;
}

/** Compact EN | VI toggle for page headers; renders nothing until switching is enabled. */
export function LocaleToggle(props: LocaleToggleProps) {
  return LOCALE_SWITCHING_ENABLED ? <LocaleToggleGroup {...props} /> : null;
}

function LocaleToggleGroup({ className }: LocaleToggleProps) {
  const t = useTranslations("common.language");
  const { current, isPending, select } = useLocaleSwitch();

  return (
    <div
      role="group"
      aria-label={t("label")}
      aria-busy={isPending}
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-[var(--color-border)] bg-neutral-100 p-0.5",
        className,
      )}
    >
      {SUPPORTED_LOCALES.map((locale) => {
        const active = current === locale;
        return (
          <button
            key={locale}
            type="button"
            lang={locale}
            disabled={isPending}
            aria-pressed={active}
            title={LOCALE_METADATA[locale].nativeLabel}
            onClick={() => select(locale)}
            className={cn(
              "min-h-9 min-w-10 cursor-pointer rounded-[10px] px-2.5 text-xs font-bold uppercase tracking-wider transition-colors disabled:cursor-wait",
              active
                ? "bg-white text-[var(--color-text)] shadow-xs"
                : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]",
            )}
          >
            <span aria-hidden="true">{locale}</span>
            <span className="sr-only">{LOCALE_METADATA[locale].nativeLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
