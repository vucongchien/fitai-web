import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { parse as parseCode } from "@babel/parser";
import { parse as parseIcu, TYPE } from "@formatjs/icu-messageformat-parser";

const ROOT = process.cwd();
const MESSAGES_DIR = path.join(ROOT, "messages");
const SRC_DIR = path.join(ROOT, "src");
const APP_DIR = path.join(SRC_DIR, "app");
const LOADER_FILE = path.join(SRC_DIR, "shared", "i18n", "messages.ts");
const LOCALIZED_FILE = path.join(ROOT, "scripts", "i18n-localized.json");
const BASE_LOCALE = "vi";
const ROOT_PROVIDED = ["common"];

const USER_FACING_ATTRS = new Set([
  "alt",
  "aria-description",
  "aria-label",
  "aria-placeholder",
  "aria-roledescription",
  "aria-valuetext",
  "label",
  "placeholder",
  "title",
]);
const LANGUAGE_NEUTRAL = new Set([
  "AI",
  "BMI",
  "cm",
  "FITAI",
  "FitAI",
  "kcal",
  "kg",
  "min",
  "PR",
  "RPE",
  "VS",
  "XP",
]);
const TOAST_METHODS = new Set(["error", "info", "loading", "success", "warning"]);
const LOCALE_METHODS = new Set(["toLocaleString", "toLocaleDateString", "toLocaleTimeString"]);
const INTL_FORMATTERS = new Set([
  "DateTimeFormat",
  "DisplayNames",
  "ListFormat",
  "NumberFormat",
  "PluralRules",
  "RelativeTimeFormat",
]);
const HARDCODED_IGNORED_DIRS = [
  path.join(SRC_DIR, "shared", "api", "gen"),
  path.join(APP_DIR, "[locale]", "test-ui"),
];

const errors = [];
const warnings = [];
const rel = (file) => path.relative(ROOT, file).replaceAll("\\", "/");

function walk(dir, predicate, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, predicate, out);
    } else if (predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

/* ---------------------------------- messages --------------------------------- */

/** Duplicate object keys, which JSON.parse silently collapses. Runs on JSON that already parsed. */
function findDuplicateKeys(text) {
  const duplicates = [];
  let i = 0;
  const skipSpace = () => {
    while (/\s/.test(text[i])) i += 1;
  };
  const readString = () => {
    const start = i;
    i += 1;
    while (text[i] !== '"') i += text[i] === "\\" ? 2 : 1;
    i += 1;
    return JSON.parse(text.slice(start, i));
  };
  const readValue = (trail) => {
    skipSpace();
    const open = text[i];
    if (open === "{" || open === "[") {
      i += 1;
      const keys = new Set();
      skipSpace();
      if (text[i] === (open === "{" ? "}" : "]")) {
        i += 1;
        return;
      }
      for (;;) {
        skipSpace();
        let next = trail;
        if (open === "{") {
          const key = readString();
          if (keys.has(key)) duplicates.push([...trail, key].join("."));
          keys.add(key);
          next = [...trail, key];
          skipSpace();
          i += 1;
        }
        readValue(next);
        skipSpace();
        const sep = text[i];
        i += 1;
        if (sep !== ",") return;
      }
    }
    if (open === '"') {
      readString();
      return;
    }
    while (i < text.length && !/[,}\]\s]/.test(text[i])) i += 1;
  };
  readValue([]);
  return duplicates;
}

function flatten(node, prefix, file, out) {
  for (const [key, value] of Object.entries(node)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (key.includes(".")) {
      errors.push(`${file}: key "${full}" contains "." (next-intl reads dots as nesting)`);
    }
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      flatten(value, full, file, out);
    } else if (typeof value !== "string") {
      errors.push(`${file}: ${full} must be a string, got ${JSON.stringify(value)}`);
    } else {
      out.set(full, value);
    }
  }
  return out;
}

function icuSignature(elements, args = new Map()) {
  for (const el of elements) {
    if (el.type === TYPE.argument) args.set(el.value, args.get(el.value) ?? "argument");
    if (el.type === TYPE.number) args.set(el.value, "number");
    if (el.type === TYPE.date) args.set(el.value, "date");
    if (el.type === TYPE.time) args.set(el.value, "time");
    if (el.type === TYPE.tag) {
      args.set(`<${el.value}>`, "tag");
      icuSignature(el.children, args);
    }
    if (el.type === TYPE.plural || el.type === TYPE.select) {
      args.set(el.value, el.type === TYPE.plural ? `plural:${el.pluralType}` : "select");
      for (const option of Object.values(el.options)) icuSignature(option.value, args);
    }
  }
  return args;
}

function describeSignature(sig) {
  return (
    [...sig.entries()]
      .map(([name, kind]) => `${name}:${kind}`)
      .sort()
      .join(", ") || "none"
  );
}

function loadMessages() {
  const locales = readdirSync(MESSAGES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  if (!locales.includes(BASE_LOCALE)) {
    errors.push(`messages/${BASE_LOCALE} is missing`);
    return { locales, namespaces: [], catalog: new Map() };
  }

  const namespaces = readdirSync(path.join(MESSAGES_DIR, BASE_LOCALE))
    .filter((file) => file.endsWith(".json"))
    .map((file) => file.slice(0, -5))
    .sort();
  const loader = readFileSync(LOADER_FILE, "utf8");
  const catalog = new Map();

  for (const locale of locales) {
    const files = readdirSync(path.join(MESSAGES_DIR, locale)).filter((f) => f.endsWith(".json"));
    for (const file of files) {
      if (!namespaces.includes(file.slice(0, -5))) {
        errors.push(`messages/${locale}/${file} has no messages/${BASE_LOCALE}/${file}`);
      }
    }
    for (const ns of namespaces) {
      const file = `messages/${locale}/${ns}.json`;
      if (!loader.includes(`messages/${locale}/${ns}.json`)) {
        errors.push(`${file} is not imported by ${rel(LOADER_FILE)}`);
      }
      const full = path.join(ROOT, file);
      if (!existsSync(full)) {
        errors.push(`${file} is missing`);
        continue;
      }
      const text = readFileSync(full, "utf8");
      let json;
      try {
        json = JSON.parse(text);
      } catch (error) {
        errors.push(`${file}: invalid JSON (${error.message})`);
        continue;
      }
      for (const dup of findDuplicateKeys(text)) errors.push(`${file}: duplicate key ${dup}`);
      for (const [key, value] of flatten(json, "", file, new Map())) {
        catalog.set(`${locale}:${ns}.${key}`, value);
      }
    }
  }
  return { locales, namespaces, catalog };
}

function auditMessages({ locales, catalog }) {
  const keysOf = (locale) =>
    new Set(
      [...catalog.keys()]
        .filter((k) => k.startsWith(`${locale}:`))
        .map((k) => k.slice(locale.length + 1)),
    );
  const baseKeys = keysOf(BASE_LOCALE);
  let identical = 0;

  for (const locale of locales) {
    const keys = keysOf(locale);
    for (const key of baseKeys)
      if (!keys.has(key)) errors.push(`messages/${locale}: missing ${key}`);
    for (const key of keys) if (!baseKeys.has(key)) errors.push(`messages/${locale}: extra ${key}`);
  }

  for (const key of baseKeys) {
    const signatures = new Map();
    for (const locale of locales) {
      const value = catalog.get(`${locale}:${key}`);
      if (value === undefined) continue;
      const where = `messages/${locale}: ${key}`;
      if (value.trim() === "") {
        errors.push(`${where} is empty`);
        continue;
      }
      try {
        const ast = parseIcu(value);
        signatures.set(locale, icuSignature(ast));
      } catch (error) {
        errors.push(`${where} is not valid ICU (${error.message})`);
      }
    }
    const base = signatures.get(BASE_LOCALE);
    for (const [locale, sig] of signatures) {
      if (base && describeSignature(sig) !== describeSignature(base)) {
        errors.push(
          `messages/${locale}: ${key} arguments {${describeSignature(sig)}} differ from ${BASE_LOCALE} {${describeSignature(base)}}`,
        );
      }
    }
    const values = locales.map((locale) => catalog.get(`${locale}:${key}`));
    if (values.every((v) => v === values[0]) && /\p{L}{3,}/u.test(values[0] ?? "")) identical += 1;
  }
  if (identical > 0) {
    warnings.push(
      `${identical} keys have the same text in every locale (brand names, or not translated yet)`,
    );
  }
  return baseKeys;
}

/* ------------------------------------ code ----------------------------------- */

function parseSource(file) {
  try {
    return parseCode(readFileSync(file, "utf8"), {
      sourceType: "module",
      plugins: ["typescript", "jsx", "importAttributes"],
      errorRecovery: true,
    });
  } catch (error) {
    errors.push(`${rel(file)}: cannot parse (${error.message})`);
    return null;
  }
}

function visit(node, fn, parent = null) {
  if (!node || typeof node.type !== "string") return;
  fn(node, parent);
  for (const key of Object.keys(node)) {
    if (key === "loc" || key === "start" || key === "end") continue;
    const child = node[key];
    if (Array.isArray(child)) {
      for (const item of child) visit(item, fn, node);
    } else if (child && typeof child.type === "string") {
      visit(child, fn, node);
    }
  }
}

const literalOf = (node) =>
  node?.type === "StringLiteral"
    ? node.value
    : node?.type === "TemplateLiteral" && node.expressions.length === 0
      ? node.quasis[0].value.cooked
      : null;

function namespaceArg(call) {
  const [arg] = call.arguments;
  const literal = literalOf(arg);
  if (literal !== null) return literal;
  if (arg?.type === "ObjectExpression") {
    const prop = arg.properties.find(
      (p) => p.key?.name === "namespace" || p.key?.value === "namespace",
    );
    return prop ? literalOf(prop.value) : null;
  }
  return arg === undefined ? "" : null;
}

function dynamicKeyGroup(node) {
  if (node?.type !== "TemplateLiteral" || node.expressions.length === 0) return null;
  const head = node.quasis[0].value.cooked;
  if (!head.endsWith(".") || head.length < 2) return null;
  return head.slice(0, -1);
}

function auditUsage(file, ast, namespaces, baseKeys, usedKeys) {
  const translators = new Map();
  const namespacesUsed = new Set();
  visit(ast, (node) => {
    if (node.type !== "VariableDeclarator" || node.id.type !== "Identifier") return;
    let call = node.init;
    if (call?.type === "AwaitExpression") call = call.argument;
    const callee = call?.type === "CallExpression" ? call.callee : null;
    if (
      callee?.type !== "Identifier" ||
      !["useTranslations", "getTranslations"].includes(callee.name)
    )
      return;
    const ns = namespaceArg(call);
    if (ns === null) {
      errors.push(`${rel(file)}:${node.loc.start.line}: ${callee.name} needs a literal namespace`);
      return;
    }
    const root = ns.split(".")[0];
    if (root && !namespaces.includes(root)) {
      errors.push(`${rel(file)}:${node.loc.start.line}: unknown namespace "${ns}"`);
      return;
    }
    if (root) namespacesUsed.add(root);
    translators.set(node.id.name, ns);
  });

  visit(ast, (node) => {
    if (node.type !== "CallExpression") return;
    const { callee } = node;
    const name =
      callee.type === "Identifier"
        ? callee.name
        : callee.type === "MemberExpression" && callee.object.type === "Identifier"
          ? callee.object.name
          : null;
    if (!translators.has(name)) return;
    const method = callee.type === "MemberExpression" ? callee.property.name : "call";
    if (!["call", "rich", "markup", "raw", "has"].includes(method)) return;
    const ns = translators.get(name);
    const where = `${rel(file)}:${node.loc.start.line}`;
    const arg = node.arguments[0];
    const candidates =
      arg?.type === "ConditionalExpression" ? [arg.consequent, arg.alternate] : [arg];
    for (const candidate of candidates) {
      const key = literalOf(candidate);
      if (key !== null) {
        const full = [ns, key].filter(Boolean).join(".");
        usedKeys.add(full);
        if (method !== "has" && !baseKeys.has(full)) {
          errors.push(`${where}: missing message "${full}"`);
        }
        continue;
      }
      if (method === "has") continue;
      const group = dynamicKeyGroup(candidate);
      if (group === null) {
        errors.push(
          `${where}: t() key must be a literal or a template under a literal group, e.g. t(\`status.\${value}\`)`,
        );
        continue;
      }
      const full = [ns, group].filter(Boolean).join(".");
      usedKeys.add(full);
      if (![...baseKeys].some((k) => k.startsWith(`${full}.`))) {
        errors.push(`${where}: dynamic key group "${full}" has no messages`);
      }
    }
  });
  return namespacesUsed;
}

function hardcodedStrings(ast) {
  const found = [];
  const add = (text, node) => {
    const value = text.replace(/\s+/g, " ").trim();
    const words = value.match(/\p{L}+/gu) ?? [];
    if (/\p{L}{2,}/u.test(value) && !words.every((word) => LANGUAGE_NEUTRAL.has(word))) {
      found.push({ line: node.loc.start.line, value });
    }
  };
  visit(ast, (node, parent) => {
    if (node.type === "JSXText") add(node.value, node);
    if (node.type === "JSXAttribute" && USER_FACING_ATTRS.has(node.name.name)) {
      const value =
        node.value?.type === "JSXExpressionContainer" ? node.value.expression : node.value;
      const literal = literalOf(value);
      if (literal !== null) add(literal, node);
    }
    if (node.type === "JSXExpressionContainer" && parent?.type === "JSXElement") {
      const literal = literalOf(node.expression);
      if (literal !== null) add(literal, node);
    }
    if (
      node.type === "CallExpression" &&
      node.callee.type === "MemberExpression" &&
      node.callee.object.name === "toast" &&
      TOAST_METHODS.has(node.callee.property.name)
    ) {
      const literal = literalOf(node.arguments[0]);
      if (literal !== null) add(literal, node);
    }
  });
  return found;
}

/** Formatting calls that pin a locale or fall back to the runtime's, instead of the active one. */
function localeFormatCalls(ast) {
  const found = [];
  const fixed = (arg) =>
    arg === undefined ||
    (arg.type === "Identifier" && arg.name === "undefined") ||
    literalOf(arg) !== null ||
    (arg.type === "ArrayExpression" && arg.elements.every((el) => literalOf(el) !== null));
  visit(ast, (node) => {
    const { callee } = node;
    if (callee?.type !== "MemberExpression" || callee.property.type !== "Identifier") return;
    const isLocaleMethod =
      node.type === "CallExpression" && LOCALE_METHODS.has(callee.property.name);
    const isIntl =
      (node.type === "NewExpression" || node.type === "CallExpression") &&
      callee.object.type === "Identifier" &&
      callee.object.name === "Intl" &&
      INTL_FORMATTERS.has(callee.property.name);
    if ((isLocaleMethod || isIntl) && fixed(node.arguments[0])) {
      const arg = literalOf(node.arguments[0]);
      found.push({
        line: node.loc.start.line,
        value: `${callee.property.name}(${arg === null ? "" : JSON.stringify(arg)})`,
      });
    }
  });
  return found;
}

/* ------------------------------ provider coverage ----------------------------- */

function resolveImport(from, spec) {
  let base;
  if (spec.startsWith("@/")) base = path.join(SRC_DIR, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  else return null;
  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function wrapsChildrenExpression(node) {
  if (!node || typeof node !== "object") return false;
  if (
    node.type === "JSXExpressionContainer" &&
    node.expression?.type === "Identifier" &&
    node.expression.name === "children"
  ) {
    return true;
  }
  for (const key of Object.keys(node)) {
    if (key === "loc" || key === "start" || key === "end") continue;
    const value = node[key];
    if (Array.isArray(value)) {
      if (value.some((item) => wrapsChildrenExpression(item))) return true;
    } else if (value && typeof value === "object" && typeof value.type === "string") {
      if (wrapsChildrenExpression(value)) return true;
    }
  }
  return false;
}

function providedNamespaces(ast) {
  const providers = [];
  visit(ast, (node) => {
    if (node.type !== "JSXElement" || node.openingElement?.name?.name !== "I18nClientProvider") {
      return;
    }
    const attr = node.openingElement.attributes.find((a) => a.name?.name === "namespaces");
    const array = attr?.value?.expression;
    if (array?.type !== "ArrayExpression") {
      errors.push(
        `I18nClientProvider at line ${node.loc.start.line} needs a literal namespaces array`,
      );
      return;
    }
    const namespaces = new Set(ROOT_PROVIDED);
    for (const el of array.elements) {
      const ns = literalOf(el);
      if (ns !== null) namespaces.add(ns);
    }
    providers.push({ namespaces, wrapsChildren: wrapsChildrenExpression(node) });
  });
  return providers;
}

/** A page plus every layout above it: what renders when the route is visited. */
function routeEntries(page) {
  const entries = [page];
  for (let dir = path.dirname(page); dir.startsWith(APP_DIR); dir = path.dirname(dir)) {
    const layout = path.join(dir, "layout.tsx");
    if (existsSync(layout)) entries.push(layout);
  }
  return entries;
}

function reachable(entries, info) {
  const seen = new Set();
  const queue = [...entries];
  while (queue.length > 0) {
    const file = queue.pop();
    if (seen.has(file) || !info.has(file)) continue;
    seen.add(file);
    queue.push(...info.get(file).imports);
  }
  return seen;
}

function effectivePageNamespaces(page, info) {
  const pageProviders = info.get(page)?.provided ?? [];
  if (pageProviders.length > 0) {
    const [first, ...rest] = pageProviders;
    const common = new Set(first.namespaces);
    for (const provider of rest) {
      for (const ns of common) {
        if (!provider.namespaces.has(ns)) common.delete(ns);
      }
    }
    return common;
  }
  for (const layout of routeEntries(page).slice(1)) {
    const wrapping = (info.get(layout)?.provided ?? []).filter((p) => p.wrapsChildren);
    if (wrapping.length > 0) {
      return new Set(wrapping[wrapping.length - 1].namespaces);
    }
  }
  return new Set(ROOT_PROVIDED);
}

function auditProviders(info) {
  const pages = walk(APP_DIR, (f) => /[\\/]page\.tsx$/.test(f));
  for (const page of pages) {
    const provided = effectivePageNamespaces(page, info);
    for (const file of reachable([page], info)) {
      const fileInfo = info.get(file);
      if (!fileInfo.isClient) continue;
      for (const ns of fileInfo.clientNamespaces) {
        if (!provided.has(ns)) {
          errors.push(
            `${rel(page)}: client ${rel(file)} uses "${ns}" but no effective I18nClientProvider above it provides it`,
          );
        }
      }
    }
  }
  return pages.length;
}

function auditLocalized(info) {
  const pages = existsSync(LOCALIZED_FILE)
    ? (JSON.parse(readFileSync(LOCALIZED_FILE, "utf8")).pages ?? [])
    : [];
  const files = new Set();
  for (const page of pages) {
    const full = path.join(ROOT, page);
    if (!info.has(full)) {
      errors.push(`${rel(LOCALIZED_FILE)}: ${page} is not a page in src/app`);
      continue;
    }
    for (const file of reachable(routeEntries(full), info)) {
      if (files.has(file)) continue;
      files.add(file);
      const { hardcoded, localeFormat } = info.get(file);
      report(file, page, hardcoded, "hardcoded UI strings. Use t() instead");
      report(
        file,
        page,
        localeFormat,
        "locale-fixed formatting calls. Use useFormatter()/getFormatter() from next-intl, or pass the active locale",
      );
    }
  }
  return { pages: pages.length, files: files.size };
}

function report(file, page, found, problem) {
  if (found.length === 0) return;
  const sample = found.map((s) => `      ${s.line}: "${s.value.slice(0, 60)}"`).join("\n");
  errors.push(`${rel(file)} (rendered by ${page}): ${found.length} ${problem}:\n${sample}`);
}

/* ------------------------------------ main ------------------------------------ */

const messages = loadMessages();
const baseKeys = new Set([...auditMessages(messages)]);

const usedKeys = new Set();
const info = new Map();

for (const file of walk(SRC_DIR, (f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(".d.ts"))) {
  if (file.includes(`${path.sep}gen${path.sep}`)) continue;
  const ast = parseSource(file);
  if (!ast) continue;
  const isClient = ast.program.directives.some((d) => d.value.value === "use client");
  const namespacesUsed = auditUsage(file, ast, messages.namespaces, baseKeys, usedKeys);
  const imports = [];
  for (const stmt of ast.program.body) {
    if (
      (stmt.type === "ImportDeclaration" ||
        stmt.type === "ExportNamedDeclaration" ||
        stmt.type === "ExportAllDeclaration") &&
      stmt.source &&
      stmt.importKind !== "type" &&
      stmt.exportKind !== "type"
    ) {
      const resolved = resolveImport(file, stmt.source.value);
      if (resolved) imports.push(resolved);
    }
  }
  const ignored = HARDCODED_IGNORED_DIRS.some((dir) => file.startsWith(dir));
  info.set(file, {
    isClient,
    clientNamespaces: namespacesUsed,
    imports,
    provided: providedNamespaces(ast),
    hardcoded: ignored || !file.endsWith(".tsx") ? [] : hardcodedStrings(ast),
    localeFormat: ignored ? [] : localeFormatCalls(ast),
  });
}

const routes = auditProviders(info);
const localized = auditLocalized(info);
const unused = [...baseKeys].filter(
  (key) => ![...usedKeys].some((u) => u === key || key.startsWith(`${u}.`)),
).length;
if (unused > 0)
  warnings.push(
    `${unused}/${baseKeys.size} message keys are not referenced by a literal t() call yet`,
  );

for (const warning of warnings) console.warn(`[audit:i18n] warn: ${warning}`);
if (errors.length > 0) {
  console.error(`[audit:i18n] FAIL (${errors.length}):`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log(
  `[audit:i18n] PASS: ${messages.locales.join(", ")} x ${messages.namespaces.length} namespaces, ${baseKeys.size} keys (ICU checked), ${routes} routes, ${localized.pages} localized pages (${localized.files} files) fully translated.`,
);
