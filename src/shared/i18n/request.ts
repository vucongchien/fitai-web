import { getRequestConfig } from "next-intl/server";

import { isAppLocale } from "./config";
import { getAllMessages } from "./messages";
import { currentLocale } from "./server";

export default getRequestConfig(async ({ locale: explicitLocale }) => {
  const locale = isAppLocale(explicitLocale) ? explicitLocale : await currentLocale();
  return { locale, messages: getAllMessages(locale) };
});
