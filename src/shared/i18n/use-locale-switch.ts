"use client";

import { useLocale } from "next-intl";
import { useTransition } from "react";

import { setLocaleAction } from "./actions";
import type { AppLocale } from "./config";

/** Saves the locale and reloads, since the locale is the root layout's segment. */
export function useLocaleSwitch() {
  const current = useLocale();
  const [isPending, startTransition] = useTransition();

  const select = (locale: AppLocale) => {
    if (isPending || locale === current) {
      return;
    }
    startTransition(async () => {
      if (await setLocaleAction(locale)) {
        window.location.reload();
      }
    });
  };

  return { current, isPending, select };
}
