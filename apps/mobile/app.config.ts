import type { ExpoConfig } from "expo/config";

const variant = process.env.APP_VARIANT ?? "production";
if (!["development", "preview", "production", "e2e"].includes(variant))
  throw new Error("Invalid APP_VARIANT");
if (variant !== "e2e" && process.env.FITAI_E2E_CA)
  throw new Error("FITAI_E2E_CA is only allowed in the e2e variant.");
if (variant === "e2e") {
  const origin = new URL(process.env.EXPO_PUBLIC_RPC_URL ?? "");
  if (origin.protocol !== "https:" || origin.hostname !== "10.0.2.2" || !process.env.FITAI_E2E_CA)
    throw new Error("The e2e variant requires emulator HTTPS and a local fixture CA.");
}
const suffix = variant === "production" ? "" : `.${variant}`;
const webOrigin = process.env.EXPO_PUBLIC_ASSET_URL
  ? new URL(process.env.EXPO_PUBLIC_ASSET_URL)
  : undefined;
const googleServicesFile = process.env.FITAI_GOOGLE_SERVICES_FILE;
const { readFileSync } = require("node:fs") as {
  readFileSync(path: string, encoding: string): string;
};
if (googleServicesFile) {
  const contents = readFileSync(googleServicesFile, "utf8");
  const firebase = JSON.parse(contents);
  if (
    contents.includes('"private_key"') ||
    contents.includes('"client_secret"') ||
    !firebase.client?.some(
      (client: { client_info?: { android_client_info?: { package_name?: string } } }) =>
        client.client_info?.android_client_info?.package_name === `com.fitai.mobile${suffix}`,
    )
  )
    throw new Error(
      "Firebase config must be a client google-services.json matching this Android variant.",
    );
}

const config: ExpoConfig = {
  name: variant === "production" ? "FITAI" : `FITAI ${variant}`,
  slug: "fitai-mobile",
  version: "0.1.0",
  orientation: "portrait",
  userInterfaceStyle: "light",
  scheme: variant === "production" ? "fitai" : `fitai-${variant}`,
  updates: { enabled: false },
  extra: {
    fitaiNativePush: Boolean(googleServicesFile),
    ...(process.env.EXPO_PUBLIC_EAS_PROJECT_ID
      ? { eas: { projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID } }
      : {}),
  },
  platforms: ["android"],
  android: {
    package: `com.fitai.mobile${suffix}`,
    googleServicesFile,
    permissions: ["android.permission.CAMERA", "android.permission.VIBRATE"],
    blockedPermissions: ["android.permission.RECORD_AUDIO"],
    allowBackup: false,
    intentFilters:
      variant === "production" && webOrigin?.protocol === "https:" && !webOrigin.port
        ? [
            {
              action: "VIEW",
              autoVerify: true,
              category: ["BROWSABLE", "DEFAULT"],
              data: [
                { scheme: "https", host: webOrigin.hostname, pathPrefix: "/challenge/invite/" },
              ],
            },
          ]
        : undefined,
  },
  plugins: [
    "expo-sharing",
    variant === "e2e" && !process.env.FITAI_E2E_UI
      ? ["expo-router", { root: "./src/native-check" }]
      : "expo-router",
    [
      "expo-font",
      {
        android: {
          fonts: [
            {
              fontFamily: "FitaiDisplay",
              fontDefinitions: [{ path: "./assets/fonts/anybody-display.ttf", weight: 700 }],
            },
            {
              fontFamily: "FitaiBody",
              fontDefinitions: [
                { path: "./assets/fonts/atkinson-regular.ttf", weight: 400 },
                { path: "./assets/fonts/atkinson-semibold.ttf", weight: 600 },
              ],
            },
          ],
        },
      },
    ],
    "expo-secure-store",
    "expo-web-browser",
    "expo-sqlite",
    ["expo-notifications", { color: "#4B57F2", defaultChannel: "default" }],
    ["expo-image-picker", { microphonePermission: false }],
    "expo-dev-client",
    "./plugins/with-native-build-path.cjs",
    [
      "./plugins/with-e2e-trust.cjs",
      { enabled: variant === "e2e", certificate: process.env.FITAI_E2E_CA },
    ],
    [
      "expo-build-properties",
      {
        android: {
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          useLegacyPackaging: variant === "preview" || variant === "e2e",
        },
      },
    ],
  ],
};

export default config;
