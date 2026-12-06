/// <reference types="vitest/globals" />
import "@testing-library/jest-dom/vitest";
import fs from "node:fs";
import path from "node:path";

import { registerAllureAutoLabels } from "./support/allure-taxonomy";

registerAllureAutoLabels();

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: vi.fn((fn: any) => fn),
}));

function loadEnMessages(): Record<string, unknown> {
  const dir = path.resolve(process.cwd(), "messages/en");
  const out: Record<string, unknown> = {};
  if (!fs.existsSync(dir)) return out;
  for (const file of fs.readdirSync(dir)) {
    if (file.endsWith(".json")) {
      const ns = file.slice(0, -5);
      out[ns] = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
    }
  }
  return out;
}

const enMessages = loadEnMessages();

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>();
  return {
    ...actual,
    useLocale: () => "en",
    useFormatter: () => actual.createFormatter({ locale: "en", timeZone: "UTC" }),
    useTranslations: (namespace?: string) =>
      actual.createTranslator({
        locale: "en",
        messages: enMessages as Parameters<typeof actual.createTranslator>[0]["messages"],
        namespace,
      }),
  };
});
