import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

import { loadNamespaceMessages, type I18nNamespace } from "./load-messages";
import { getRequestLocale } from "./server";

interface ScopedI18nProviderProps {
  namespaces: readonly I18nNamespace[];
  children: ReactNode;
}

/** Server boundary that ships only the requested locale and namespaces to client descendants. */
export async function ScopedI18nProvider({ namespaces, children }: ScopedI18nProviderProps) {
  const locale = await getRequestLocale();
  const messages = await loadNamespaceMessages(locale, namespaces);

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <div className="contents" data-locale={locale} lang={locale}>
        {children}
      </div>
    </NextIntlClientProvider>
  );
}
