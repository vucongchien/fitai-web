const { X509Certificate } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { withAndroidManifest, withDangerousMod } = require("expo/config-plugins");

const resource = "@xml/fitai_e2e_network_security";
const xml = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false">
    <trust-anchors><certificates src="system" /></trust-anchors>
  </base-config>
  <domain-config cleartextTrafficPermitted="false">
    <domain includeSubdomains="false">10.0.2.2</domain>
    <trust-anchors><certificates src="@raw/fitai_e2e_ca" /></trust-anchors>
  </domain-config>
</network-security-config>
`;

module.exports = function withE2eTrust(config, { enabled = false, certificate } = {}) {
  if (enabled && (config.android?.package !== "com.fitai.mobile.e2e" || !certificate))
    throw new Error("Local test trust requires the e2e package and an explicit public CA.");
  config = withAndroidManifest(config, (result) => {
    const application = result.modResults.manifest.application?.[0];
    if (!application) throw new Error("Android application is missing.");
    if (enabled) application.$["android:networkSecurityConfig"] = resource;
    else if (application.$["android:networkSecurityConfig"] === resource)
      delete application.$["android:networkSecurityConfig"];
    return result;
  });
  return withDangerousMod(config, [
    "android",
    async (result) => {
      const resources = path.join(result.modRequest.platformProjectRoot, "app/src/main/res");
      const caPath = path.join(resources, "raw/fitai_e2e_ca.pem");
      const xmlPath = path.join(resources, "xml/fitai_e2e_network_security.xml");
      if (!enabled) {
        await Promise.all([fs.rm(caPath, { force: true }), fs.rm(xmlPath, { force: true })]);
        return result;
      }
      const pem = await fs.readFile(certificate, "utf8");
      if (pem.includes("PRIVATE KEY") || !new X509Certificate(pem).ca)
        throw new Error("Only a public CA certificate may enter the e2e app.");
      await Promise.all([
        fs.mkdir(path.dirname(caPath), { recursive: true }),
        fs.mkdir(path.dirname(xmlPath), { recursive: true }),
      ]);
      await Promise.all([fs.writeFile(caPath, pem), fs.writeFile(xmlPath, xml)]);
      return result;
    },
  ]);
};
