import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
// @vitest-environment node
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { rootCertificates } from "node:tls";

import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(new URL("../../apps/mobile/package.json", import.meta.url));
const withTrust = require("./plugins/with-e2e-trust.cjs");
const directories: string[] = [];
const resource = "@xml/fitai_e2e_network_security";

async function workspace() {
  const directory = await mkdtemp(path.join(tmpdir(), "fitai-trust-"));
  directories.push(directory);
  return directory;
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true })));
});

describe("local native test trust", () => {
  it("rejects enabling test trust for an installable application package", () => {
    expect(() =>
      withTrust(
        { android: { package: "com.fitai.mobile.preview" } },
        {
          enabled: true,
          certificate: "ca.pem",
        },
      ),
    ).toThrow("e2e package");
  });

  it("removes owned CA resources and manifest trust when switching back to preview", async () => {
    const directory = await workspace();
    const resources = path.join(directory, "app/src/main/res");
    await mkdir(path.join(resources, "raw"), { recursive: true });
    await mkdir(path.join(resources, "xml"), { recursive: true });
    const ca = path.join(resources, "raw/fitai_e2e_ca.pem");
    const xml = path.join(resources, "xml/fitai_e2e_network_security.xml");
    const other = path.join(resources, "raw/application.txt");
    await Promise.all([
      writeFile(ca, "old CA"),
      writeFile(xml, "old XML"),
      writeFile(other, "keep"),
    ]);
    const config = withTrust({ android: { package: "com.fitai.mobile.preview" } });
    const modRequest = { platformProjectRoot: directory };
    const manifest = {
      manifest: { application: [{ $: { "android:networkSecurityConfig": resource } }] },
    };
    const result = await config.mods.android.manifest({ modResults: manifest, modRequest });
    await config.mods.android.dangerous({ modRequest });
    expect(result.modResults.manifest.application[0].$).not.toHaveProperty(
      "android:networkSecurityConfig",
    );
    await expect(readFile(ca)).rejects.toMatchObject({ code: "ENOENT" });
    await expect(readFile(xml)).rejects.toMatchObject({ code: "ENOENT" });
    expect(await readFile(other, "utf8")).toBe("keep");
  });

  it("preserves an unrelated application network policy", async () => {
    const config = withTrust({ android: { package: "com.fitai.mobile" } });
    const manifest = {
      manifest: { application: [{ $: { "android:networkSecurityConfig": "@xml/other" } }] },
    };
    const result = await config.mods.android.manifest({ modResults: manifest, modRequest: {} });
    expect(result.modResults.manifest.application[0].$["android:networkSecurityConfig"]).toBe(
      "@xml/other",
    );
  });

  it("trusts a public CA only for the emulator host", async () => {
    const directory = await workspace();
    const certificate = path.join(directory, "public.pem");
    await writeFile(certificate, rootCertificates[0]);
    const config = withTrust(
      { android: { package: "com.fitai.mobile.e2e" } },
      { enabled: true, certificate },
    );
    await config.mods.android.dangerous({ modRequest: { platformProjectRoot: directory } });
    const xml = await readFile(
      path.join(directory, "app/src/main/res/xml/fitai_e2e_network_security.xml"),
      "utf8",
    );
    expect(xml).toContain('<domain includeSubdomains="false">10.0.2.2</domain>');
    expect(xml).not.toContain('cleartextTrafficPermitted="true"');
    expect(
      await readFile(path.join(directory, "app/src/main/res/raw/fitai_e2e_ca.pem"), "utf8"),
    ).toBe(rootCertificates[0]);
  });

  it("rejects private key material before writing Android resources", async () => {
    const directory = await workspace();
    const certificate = path.join(directory, "invalid.pem");
    await writeFile(certificate, `${rootCertificates[0]}\n-----BEGIN PRIVATE KEY-----`);
    const config = withTrust(
      { android: { package: "com.fitai.mobile.e2e" } },
      { enabled: true, certificate },
    );
    await expect(
      config.mods.android.dangerous({ modRequest: { platformProjectRoot: directory } }),
    ).rejects.toThrow("public CA");
    await expect(
      readFile(path.join(directory, "app/src/main/res/raw/fitai_e2e_ca.pem")),
    ).rejects.toMatchObject({ code: "ENOENT" });
  });
});
