import { render, type RenderOptions } from "@testing-library/react";
import { createFormatter, createTranslator, NextIntlClientProvider } from "next-intl";
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

import auth from "../../messages/en/auth.json";
import challenge from "../../messages/en/challenge.json";
import common from "../../messages/en/common.json";
import home from "../../messages/en/home.json";
import lab from "../../messages/en/lab.json";
import landing from "../../messages/en/landing.json";
import live from "../../messages/en/live.json";
import nutrition from "../../messages/en/nutrition.json";
import onboarding from "../../messages/en/onboarding.json";
import partner from "../../messages/en/partner.json";
import profile from "../../messages/en/profile.json";
import settings from "../../messages/en/settings.json";
import social from "../../messages/en/social.json";
import workout from "../../messages/en/workout.json";

export const EN_MESSAGES = {
  auth,
  challenge,
  common,
  home,
  lab,
  landing,
  live,
  nutrition,
  onboarding,
  partner,
  profile,
  settings,
  social,
  workout,
};

const LOCALE = "en";
const TIME_ZONE = "UTC";

export function IntlTestProvider({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider locale={LOCALE} messages={EN_MESSAGES} timeZone={TIME_ZONE}>
      {children}
    </NextIntlClientProvider>
  );
}

/** render() inside an English NextIntlClientProvider; rerender keeps the wrapper. */
export function renderWithIntl(ui: ReactElement, options?: Omit<RenderOptions, "wrapper">) {
  return render(ui, { wrapper: IntlTestProvider, ...options });
}

/** Stand-in for "next-intl/server" backed by the English messages. */
export const nextIntlServerMock = {
  getTranslations: async (namespace?: string) =>
    createTranslator({ locale: LOCALE, messages: EN_MESSAGES, namespace }),
  getFormatter: async () => createFormatter({ locale: LOCALE, timeZone: TIME_ZONE }),
  getLocale: async () => LOCALE,
};

/** Stand-in for I18nClientProvider: the test wrapper already provides every namespace. */
export const i18nClientProviderMock = {
  I18nClientProvider: ({ children }: { children: ReactNode }) => children,
};

const isAsyncComponent = (type: unknown): type is (props: unknown) => Promise<ReactNode> =>
  typeof type === "function" && type.constructor.name === "AsyncFunction";

/** Awaits async server components in a tree so the client renderer can mount the result. */
export async function resolveServerComponents(node: ReactNode): Promise<ReactNode> {
  if (Array.isArray(node)) {
    return Promise.all(node.map(resolveServerComponents));
  }
  if (!isValidElement<Record<string, unknown>>(node)) {
    return node;
  }
  if (isAsyncComponent(node.type)) {
    return resolveServerComponents(await node.type(node.props));
  }
  const entries = await Promise.all(
    Object.entries(node.props).map(async ([key, value]) => [
      key,
      isValidElement(value) || Array.isArray(value)
        ? await resolveServerComponents(value as ReactNode)
        : value,
    ]),
  );
  return cloneElement(node, Object.fromEntries(entries));
}

/** Renders a server component tree in English: awaits async components, then mounts it. */
export async function renderServerWithIntl(ui: ReactElement) {
  return renderWithIntl((await resolveServerComponents(ui)) as ReactElement);
}
