import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const ROOT_DIR = process.cwd();
const MESSAGES_DIR = path.resolve(ROOT_DIR, "messages");
const SRC_DIR = path.resolve(ROOT_DIR, "src");
const APP_DIR = path.resolve(SRC_DIR, "app");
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

function walkFiles(dir, predicate, results = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, predicate, results);
    } else if (predicate(fullPath)) {
      results.push(fullPath);
    }
  }
  return results;
}

function resolveImportPath(fromFile, specifier) {
  let base;
  if (specifier.startsWith("@/")) {
    base = path.join(SRC_DIR, specifier.slice(2));
  } else if (specifier.startsWith(".")) {
    base = path.resolve(path.dirname(fromFile), specifier);
  } else {
    return null;
  }

  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

function extractNamespacesUsed(source) {
  const namespaces = new Set();
  for (const match of source.matchAll(/\buseTranslations\(\s*["']([^"']+)["']\s*\)/g)) {
    const rootNs = match[1].split(".")[0];
    if (rootNs) {
      namespaces.add(rootNs);
    }
  }
  return namespaces;
}

function extractProvidedNamespaces(source) {
  const provided = new Set(["common"]);
  let hasProvider = false;
  for (const match of source.matchAll(/<ScopedI18nProvider[^>]*namespaces=\{\[([^\]]*)\]\}/gs)) {
    hasProvider = true;
    for (const nsMatch of match[1].matchAll(/["']([^"']+)["']/g)) {
      provided.add(nsMatch[1]);
    }
  }
  return { hasProvider, provided };
}

function collectTransitiveNamespaces(entryFile, maxDepth = 5) {
  const visited = new Set();
  const used = new Map();

  function visit(filePath, depth) {
    if (depth > maxDepth || visited.has(filePath)) {
      return;
    }
    visited.add(filePath);
    let source;
    try {
      source = readFileSync(filePath, "utf8");
    } catch {
      return;
    }

    for (const ns of extractNamespacesUsed(source)) {
      if (!used.has(ns)) {
        used.set(ns, path.relative(ROOT_DIR, filePath));
      }
    }

    for (const match of source.matchAll(
      /(?:import|export)\s+(?:type\s+)?[\s\S]*?from\s+["']([^"']+)["']/g,
    )) {
      if (/^import\s+type\b|^export\s+type\b/.test(match[0])) {
        continue;
      }
      const resolved = resolveImportPath(filePath, match[1]);
      if (resolved && !resolved.includes(`${path.sep}api${path.sep}gen${path.sep}`)) {
        visit(resolved, depth + 1);
      }
    }
  }

  visit(entryFile, 0);
  return used;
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
  const baseFileSet = new Set(baseFiles);
  const baseNamespaces = new Set(baseFiles.map((f) => f.replace(/\.json$/, "")));

  const errors = [];

  for (const file of baseFiles) {
    const basePath = path.join(MESSAGES_DIR, BASE_LOCALE, file);
    const baseKeys = flattenKeys(JSON.parse(readFileSync(basePath, "utf8")));
    for (const [key, value] of Object.entries(baseKeys)) {
      if (value.trim().length === 0) {
        errors.push(`Empty translation value in messages/${BASE_LOCALE}/${file}: ${key}`);
      }
    }
  }

  for (const locale of locales) {
    if (locale === BASE_LOCALE) {
      continue;
    }

    const targetFiles = readdirSync(path.join(MESSAGES_DIR, locale))
      .filter((file) => file.endsWith(".json"))
      .sort();

    for (const file of targetFiles) {
      if (!baseFileSet.has(file)) {
        errors.push(
          `Extra JSON file in messages/${locale}/${file} (missing in messages/${BASE_LOCALE}/)`,
        );
      }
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
        if (targetKeys[key].trim().length === 0) {
          errors.push(`Empty translation value in messages/${locale}/${file}: ${key}`);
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

  const sourceFiles = walkFiles(SRC_DIR, (f) => /\.(ts|tsx)$/.test(f));
  for (const file of sourceFiles) {
    const source = readFileSync(file, "utf8");
    for (const ns of extractNamespacesUsed(source)) {
      if (!baseNamespaces.has(ns)) {
        errors.push(
          `Unknown i18n namespace "${ns}" used in ${path.relative(ROOT_DIR, file)} (no messages/${BASE_LOCALE}/${ns}.json)`,
        );
      }
    }
  }

  const pageFiles = walkFiles(APP_DIR, (f) => path.basename(f) === "page.tsx");
  for (const pageFile of pageFiles) {
    const pageSource = readFileSync(pageFile, "utf8");
    const { hasProvider, provided } = extractProvidedNamespaces(pageSource);
    const used = collectTransitiveNamespaces(pageFile);

    for (const [ns, origin] of used.entries()) {
      if (!provided.has(ns)) {
        const hint = hasProvider
          ? `missing "${ns}" in ScopedI18nProvider`
          : `missing ScopedI18nProvider for "${ns}"`;
        errors.push(`Route ${path.relative(ROOT_DIR, pageFile)}: ${hint} (required by ${origin})`);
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
    `[audit:i18n] PASS: ${locales.length} locales (${locales.join(", ")}) x ${baseFiles.length} namespaces + ${pageFiles.length} routes verified.`,
  );
}

auditLocales();
