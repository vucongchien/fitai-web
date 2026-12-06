/// <reference types="vitest/globals" />
import "@testing-library/jest-dom/vitest";
import fs from "node:fs";
import path from "node:path";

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

function resolveMessage(obj: Record<string, unknown>, pathKey: string): string | undefined {
  let cur: unknown = obj;
  for (const part of pathKey.split(".")) {
    if (!cur || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === "string" ? cur : undefined;
}

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>();
  return {
    ...actual,
    useLocale: () => "en",
    useTranslations: (namespace?: string) => {
      const t = (key: string, values?: Record<string, unknown>) => {
        const fullKey = namespace ? `${namespace}.${key}` : key;
        let msg = resolveMessage(enMessages, fullKey) ?? key;
        if (values) {
          msg = msg.replace(
            /\{(\w+),\s*plural,\s*one\s*\{([^}]*)\}\s*other\s*\{([^}]*)\}\}/g,
            (_m, k, one, other) => (Number(values[k]) === 1 ? one : other),
          );
          for (const [k, v] of Object.entries(values)) {
            msg = msg.replaceAll(`{${k}}`, String(v));
          }
        }
        return msg;
      };
      t.rich = (key: string, values?: Record<string, unknown>) => t(key, values);
      t.raw = (key: string) => {
        const fullKey = namespace ? `${namespace}.${key}` : key;
        return resolveMessage(enMessages, fullKey) ?? key;
      };
      return t;
    },
  };
});
