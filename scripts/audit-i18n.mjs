import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const MESSAGES_DIR = path.resolve(process.cwd(), "messages");
const BASE_LOCALE = "vi";

function flattenKeys(obj, prefix = "") {
  return Object.entries(obj).reduce((acc, [key, value]) => {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(acc, flattenKeys(value, fullKey));
    } else {
      acc[fullKey] = String(value);
    }
    return acc;
  }, {});
}

function extractPlaceholders(text) {
  return [...text.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]).sort();
}

function auditLocales() {
  const locales = readdirSync(MESSAGES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  if (!locales.includes(BASE_LOCALE)) {
    console.error(`[audit:i18n] Missing base locale directory: messages/${BASE_LOCALE}`);
    process.exit(1);
  }

  const baseFiles = readdirSync(path.join(MESSAGES_DIR, BASE_LOCALE))
    .filter((file) => file.endsWith(".json"))
    .sort();

  const errors = [];

  for (const locale of locales) {
    if (locale === BASE_LOCALE) {
      continue;
    }

    for (const file of baseFiles) {
      const basePath = path.join(MESSAGES_DIR, BASE_LOCALE, file);
      const targetPath = path.join(MESSAGES_DIR, locale, file);

      let targetJson;
      try {
        targetJson = JSON.parse(readFileSync(targetPath, "utf8"));
      } catch {
        errors.push(`Missing or invalid JSON file: messages/${locale}/${file}`);
        continue;
      }

      const baseKeys = flattenKeys(JSON.parse(readFileSync(basePath, "utf8")));
      const targetKeys = flattenKeys(targetJson);

      for (const [key, baseValue] of Object.entries(baseKeys)) {
        if (!(key in targetKeys)) {
          errors.push(`Missing key in messages/${locale}/${file}: ${key}`);
          continue;
        }
        const baseVars = extractPlaceholders(baseValue);
        const targetVars = extractPlaceholders(targetKeys[key]);
        if (baseVars.join(",") !== targetVars.join(",")) {
          errors.push(
            `Placeholder mismatch in messages/${locale}/${file} (${key}): expected {${baseVars.join(", ")}}, got {${targetVars.join(", ")}}`,
          );
        }
      }

      for (const key of Object.keys(targetKeys)) {
        if (!(key in baseKeys)) {
          errors.push(`Extra key in messages/${locale}/${file}: ${key}`);
        }
      }
    }
  }

  if (errors.length > 0) {
    console.error("[audit:i18n] Failed with errors:");
    for (const error of errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }

  console.log(
    `[audit:i18n] PASS: ${locales.length} locales (${locales.join(", ")}) x ${baseFiles.length} namespaces are in sync.`,
  );
}

auditLocales();
