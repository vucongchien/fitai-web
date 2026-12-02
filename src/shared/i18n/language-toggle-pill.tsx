"use client";

import { QueryClientContext } from "@tanstack/react-query";
import { Globe } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { use, useTransition } from "react";

import { setLocaleAction } from "@/shared/i18n/actions";
import { LOCALE_METADATA, SUPPORTED_LOCALES, type AppLocale } from "@/shared/i18n/config";
import { cn } from "@/shared/lib/cn";

interface LanguageTogglePillProps {
  className?: string;
}

/** Compact VI | EN toggle for public entry pages (Landing, Login, Onboarding). */
export function LanguageTogglePill({ className }: LanguageTogglePillProps) {
  const router = useRouter();
  const queryClient = use(QueryClientContext);
  const currentLocale = useLocale() as AppLocale;
  const [isPending, startTransition] = useTransition();

  const handleSelect = (nextLocale: AppLocale) => {
    if (isPending || nextLocale === currentLocale) {
      return;
    }

    startTransition(async () => {
      try {
        const result = await setLocaleAction(nextLocale);
        if (!result.ok) {
          return;
        }
        document.documentElement.lang = result.locale;
        await queryClient?.invalidateQueries();
        router.refresh();
      } catch (error) {
        console.error("[LanguageTogglePill] failed to switch locale:", error);
      }
    });
  };

  return (
    <div
      role="group"
      aria-label="Language"
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full border border-neutral-200/90 bg-white/90 p-0.5 shadow-2xs backdrop-blur-xs",
        className,
      )}
    >
      <Globe aria-hidden="true" className="ml-1.5 mr-0.5 h-3.5 w-3.5 text-neutral-400 shrink-0" />
      {SUPPORTED_LOCALES.map((code) => {
        const isActive = currentLocale === code;
        return (
          <button
            key={code}
            type="button"
            disabled={isPending}
            aria-pressed={isActive}
            title={LOCALE_METADATA[code].nativeLabel}
            onClick={() => handleSelect(code)}
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-bold leading-none uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-60",
              isActive
                ? "bg-neutral-900 text-white"
                : "text-neutral-500 hover:text-neutral-900",
            )}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
