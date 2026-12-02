import { getRequestConfig } from "next-intl/server";

import { loadNamespaceMessages } from "./load-messages";
import { getRequestLocale } from "./server";

export default getRequestConfig(async () => {
  const locale = await getRequestLocale();
  const messages = await loadNamespaceMessages(locale, ["common"]);

  return {
    locale,
    messages,
  };
});
