import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

import { pickMessages, type I18nNamespace } from "./messages";
import { currentLocale } from "./server";

interface I18nClientProviderProps {
  namespaces: readonly I18nNamespace[];
  children: ReactNode;
}

/** Gives client components below it "common" plus the listed namespaces in the page locale. */
export async function I18nClientProvider({ namespaces, children }: I18nClientProviderProps) {
  const locale = await currentLocale();
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={pickMessages(locale, ["common", ...namespaces])}
    >
      {children}
    </NextIntlClientProvider>
  );
}
