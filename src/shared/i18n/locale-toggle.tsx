"use client";

import { Check, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";

import { cn } from "@/shared/lib/cn";

import {
  DEFAULT_LOCALE,
  isAppLocale,
  LOCALE_METADATA,
  LOCALE_SWITCHING_ENABLED,
  SUPPORTED_LOCALES,
} from "./config";
import { LocaleFlag } from "./locale-flag";
import { useLocaleSwitch } from "./use-locale-switch";

interface LocaleToggleProps {
  className?: string;
}

/** Flag button with a language menu; hidden until switching is enabled. */
export function LocaleToggle(props: LocaleToggleProps) {
  return LOCALE_SWITCHING_ENABLED ? <LocaleMenu {...props} /> : null;
}

function LocaleMenu({ className }: LocaleToggleProps) {
  const t = useTranslations("common.language");
  const { current, isPending, select } = useLocaleSwitch();
  const menuId = `locale-menu-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const anchor = `--${menuId}`;
  const active = isAppLocale(current) ? current : DEFAULT_LOCALE;

  return (
    <>
      <button
        type="button"
        popoverTarget={menuId}
        aria-label={`${t("label")}: ${LOCALE_METADATA[active].nativeLabel}`}
        aria-haspopup="menu"
        disabled={isPending}
        style={{ anchorName: anchor }}
        className={cn(
          "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-bold uppercase tracking-wider text-[var(--color-text)] transition-colors hover:bg-neutral-50 disabled:cursor-wait disabled:opacity-60",
          className,
        )}
      >
        <LocaleFlag locale={active} />
        <span aria-hidden="true">{active}</span>
        <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 text-[var(--color-text-muted)]" />
      </button>

      <div
        id={menuId}
        popover="auto"
        role="menu"
        aria-label={t("label")}
        style={{ positionAnchor: anchor }}
        className="locale-menu min-w-44 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-lg"
      >
        {SUPPORTED_LOCALES.map((locale) => {
          const selected = locale === active;
          return (
            <button
              key={locale}
              type="button"
              role="menuitemradio"
              aria-checked={selected}
              lang={locale}
              popoverTarget={menuId}
              popoverTargetAction="hide"
              onClick={() => select(locale)}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[var(--color-text)] hover:bg-neutral-100 focus-visible:bg-neutral-100"
            >
              <LocaleFlag locale={locale} />
              <span className="flex-1">{LOCALE_METADATA[locale].nativeLabel}</span>
              <Check
                aria-hidden="true"
                className={cn(
                  "h-4 w-4 stroke-[2.5] text-[var(--color-action)]",
                  !selected && "invisible",
                )}
              />
            </button>
          );
        })}
      </div>
    </>
  );
}
