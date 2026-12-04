import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRIPT = path.resolve("scripts/audit-i18n.mjs");

let root = "";

function write(file: string, content: string) {
  const full = path.join(root, file);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, content);
}

function messages(locale: "en" | "vi", ns: string, body: Record<string, unknown>) {
  write(`messages/${locale}/${ns}.json`, JSON.stringify(body));
}

function audit(...args: string[]) {
  const res = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: root, encoding: "utf8" });
  return { ok: res.status === 0, out: `${res.stdout}${res.stderr}` };
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "audit-i18n-"));
  mkdirSync(path.join(root, "scripts"));
  messages("vi", "common", { save: "Lưu", greet: "Chào {name}" });
  messages("en", "common", { save: "Save", greet: "Hi {name}" });
  messages("vi", "home", { title: "Trang chủ" });
  messages("en", "home", { title: "Home" });
  write(
    "src/shared/i18n/messages.ts",
    ["en", "vi"]
      .flatMap((l) => ["common", "home"].map((n) => `import "messages/${l}/${n}.json";`))
      .join("\n"),
  );
  write(
    "src/app/[locale]/layout.tsx",
    "export default function L({ children }) { return children; }\n",
  );
  write("src/app/[locale]/page.tsx", "export default function P() { return null; }\n");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("audit-i18n messages", () => {
  it("passes a consistent catalog", () => {
    expect(audit()).toMatchObject({ ok: true });
  });

  it("reports a key missing from one locale", () => {
    messages("en", "common", { save: "Save" });
    expect(audit().out).toContain("messages/en: missing common.greet");
  });

  it("reports placeholders that differ between locales", () => {
    messages("en", "common", { save: "Save", greet: "Hi {user}" });
    expect(audit().out).toContain("arguments {user:argument} differ from vi {name:argument}");
  });

  it("reports invalid ICU and plurals without other", () => {
    messages("vi", "home", { title: "{count, plural, one {# bài}}" });
    messages("en", "home", { title: "Home {" });
    const { out } = audit();
    expect(out).toContain("MISSING_OTHER_CLAUSE");
    expect(out).toContain("home.title is not valid ICU");
  });

  it("reports duplicate keys that JSON.parse would hide", () => {
    write("messages/en/home.json", '{ "title": "Home", "title": "Again" }');
    expect(audit().out).toContain("duplicate key title");
  });

  it("reports a namespace the loader does not import", () => {
    messages("vi", "extra", { a: "A" });
    messages("en", "extra", { a: "A" });
    expect(audit().out).toContain("messages/en/extra.json is not imported");
  });
});

describe("audit-i18n code", () => {
  it("reports t() keys that do not exist", () => {
    write(
      "src/features/x.tsx",
      'import { useTranslations } from "next-intl";\nexport function X() { const t = useTranslations("common"); return t("sav"); }\n',
    );
    expect(audit().out).toContain('missing message "common.sav"');
  });

  it("requires a provider for client namespaces beyond common", () => {
    write(
      "src/features/hero.tsx",
      '"use client";\nimport { useTranslations } from "next-intl";\nexport function Hero() { const t = useTranslations("home"); return t("title"); }\n',
    );
    write(
      "src/app/[locale]/page.tsx",
      'import { Hero } from "@/features/hero";\nexport default function P() { return <Hero />; }\n',
    );
    expect(audit().out).toContain('uses "home" but no I18nClientProvider above it provides it');

    write(
      "src/app/[locale]/page.tsx",
      'import { Hero } from "@/features/hero";\nexport default function P() { return <I18nClientProvider namespaces={["home"]}><Hero /></I18nClientProvider>; }\n',
    );
    expect(audit()).toMatchObject({ ok: true });
  });
});

describe("audit-i18n hardcoded strings ratchet", () => {
  const component = (text: string) =>
    `export function C() { return <button aria-label="Close dialog">${text}</button>; }\n`;

  it("records a first baseline, then rejects new strings", () => {
    write("src/features/c.tsx", component("Save changes"));
    expect(audit("--update")).toMatchObject({ ok: true });
    expect(JSON.parse(readFileSync(path.join(root, "scripts/i18n-baseline.json"), "utf8"))).toEqual(
      {
        hardcoded: { "src/features/c.tsx": 2 },
        localeFormat: {},
      },
    );

    write("src/features/c.tsx", component("Save <b>changes</b> now"));
    const { ok, out } = audit("--update");
    expect(ok).toBe(false);
    expect(out).toContain("4 hardcoded UI strings, baseline allows 2");
  });

  it("asks to lower the baseline once strings move to messages", () => {
    write("src/features/c.tsx", component("Save changes"));
    audit("--update");
    write("src/features/c.tsx", component("{t('save')}"));
    expect(audit().out).toContain('1 strings moved to messages; run "pnpm audit:i18n --update"');
    expect(audit("--update")).toMatchObject({ ok: true });
    expect(audit()).toMatchObject({ ok: true });
  });

  it("ignores language-neutral units and non-letters", () => {
    write("src/features/c.tsx", "export function C() { return <p>kg {'·'} 42 XP</p>; }\n");
    write("src/features/d.tsx", "export function D() { return <p>kcal</p>; }\n");
    expect(audit()).toMatchObject({ ok: true });
  });
});

describe("audit-i18n dynamic keys", () => {
  const usage = (call: string) =>
    `import { useTranslations } from "next-intl";\nexport function X({ s, k }) { const t = useTranslations("common"); return ${call}; }\n`;

  beforeEach(() => {
    messages("vi", "common", {
      save: "Lưu",
      greet: "Chào {name}",
      status: { on: "Bật", off: "Tắt" },
    });
    messages("en", "common", {
      save: "Save",
      greet: "Hi {name}",
      status: { on: "On", off: "Off" },
    });
  });

  it("accepts a template key under an existing group", () => {
    write("src/features/x.tsx", usage("t(`status.${s}`)"));
    expect(audit()).toMatchObject({ ok: true });
  });

  it("reports a template key whose group has no messages", () => {
    write("src/features/x.tsx", usage("t(`state.${s}`)"));
    expect(audit().out).toContain('dynamic key group "common.state" has no messages');
  });

  it("reports keys without a literal group", () => {
    write("src/features/x.tsx", usage("t(k)"));
    expect(audit().out).toContain("t() key must be a literal");
    write("src/features/x.tsx", usage("t(`${s}.on`)"));
    expect(audit().out).toContain("t() key must be a literal");
  });

  it("checks both branches of a conditional key", () => {
    write("src/features/x.tsx", usage('t(s ? "save" : "sav")'));
    expect(audit().out).toContain('missing message "common.sav"');
  });
});

describe("audit-i18n locale formatting ratchet", () => {
  const fmt = (body: string) => `export function f(d: Date, n: number) { return [${body}]; }\n`;

  it("flags fixed or missing locales and accepts a passed locale", () => {
    write(
      "src/features/f.ts",
      fmt(
        'n.toLocaleString("en-US"), d.toLocaleDateString(), new Intl.NumberFormat("vi-VN"), d.toLocaleTimeString(undefined)',
      ),
    );
    const { ok, out } = audit();
    expect(ok).toBe(false);
    expect(out).toContain("src/features/f.ts: 4 locale-fixed formatting calls, baseline allows 0");

    write(
      "src/features/f.ts",
      fmt("n.toLocaleString(locale), new Intl.DateTimeFormat(locale, {})"),
    );
    expect(audit()).toMatchObject({ ok: true });
  });

  it("seeds a new baseline section once, then only lowers it", () => {
    write("src/features/f.ts", fmt('n.toLocaleString("en-US")'));
    write("scripts/i18n-baseline.json", JSON.stringify({ hardcoded: {} }));
    expect(audit("--update")).toMatchObject({ ok: true });
    expect(
      JSON.parse(readFileSync(path.join(root, "scripts/i18n-baseline.json"), "utf8")).localeFormat,
    ).toEqual({ "src/features/f.ts": 1 });

    write("src/features/f.ts", fmt('n.toLocaleString("en-US"), d.toLocaleDateString()'));
    expect(audit("--update").out).toContain("2 locale-fixed formatting calls, baseline allows 1");
  });
});
