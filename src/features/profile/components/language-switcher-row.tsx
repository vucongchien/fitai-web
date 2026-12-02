"use client";

import { QueryClientContext } from "@tanstack/react-query";
import { Languages } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { use, useState, useTransition } from "react";

import { setLocaleAction } from "@/shared/i18n/actions";
import { LOCALE_METADATA, SUPPORTED_LOCALES, type AppLocale } from "@/shared/i18n/config";
import { cn } from "@/shared/lib/cn";

export function LanguageSwitcherRow() {
  const router = useRouter();
  const queryClient = use(QueryClientContext);
  const currentLocale = useLocale() as AppLocale;
  const t = useTranslations("settings.rows.language");
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSelectLocale = (nextLocale: AppLocale) => {
    if (isPending || nextLocale === currentLocale) {
      return;
    }

    setErrorMessage(null);
    startTransition(async () => {
      try {
        const result = await setLocaleAction(nextLocale);
        if (!result.ok) {
          setErrorMessage(t("error"));
          return;
        }
        document.documentElement.lang = result.locale;
        await queryClient?.invalidateQueries();
        router.refresh();
      } catch (error) {
        console.error("[LanguageSwitcherRow] failed to switch locale:", error);
        setErrorMessage(t("error"));
      }
    });
  };

  return (
    <div className="px-5 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
            <Languages className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-[16px] font-bold text-neutral-800 truncate">{t("label")}</div>
            <div className="text-[13px] font-medium text-neutral-400 mt-0.5">
              {isPending ? t("updating") : t("description")}
            </div>
          </div>
        </div>

        <div
          role="group"
          aria-label={t("label")}
          className="inline-flex shrink-0 items-center rounded-xl bg-neutral-100 p-1 self-start sm:self-center"
        >
          {SUPPORTED_LOCALES.map((localeCode) => {
            const isActive = currentLocale === localeCode;
            return (
              <button
                key={localeCode}
                type="button"
                disabled={isPending}
                aria-pressed={isActive}
                onClick={() => handleSelectLocale(localeCode)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-[13px] font-bold transition-all cursor-pointer disabled:opacity-60",
                  isActive
                    ? "bg-white text-neutral-900 shadow-2xs"
                    : "text-neutral-500 hover:text-neutral-800",
                )}
              >
                {LOCALE_METADATA[localeCode].nativeLabel}
              </button>
            );
          })}
        </div>
      </div>

      {errorMessage && (
        <p role="alert" className="mt-2 text-[13px] font-medium text-red-600">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
