# FITAI Android

Expo SDK 57, React Native 0.86 and native gRPC through the existing gateway. This is an implementation in progress; see [acceptance status](../../docs/MOBILE_ACCEPTANCE.md).

## Local checks

From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm --filter @fitai/mobile exec expo install --check
pnpm audit:mobile
pnpm typecheck:mobile
pnpm test:mobile
pnpm --filter @fitai/mobile export:android
```

Native modules require a development build; Expo Go cannot run this application. Configure the public RPC origin with a trusted HTTPS certificate and HTTP/2. The app rejects plaintext endpoints. The VPS HTTPS edge is deployed; the updated Core/gateway rollout is still separate work documented in the acceptance status.

```sh
APP_VARIANT=development pnpm --filter @fitai/mobile exec expo prebuild --platform android --no-install
pnpm --filter @fitai/mobile android
```

On Windows, set environment variables with PowerShell `$env:NAME='value'`. Use Android Studio's JDK 21 and set `ANDROID_HOME` to the SDK. Generated `android/` and `ios/` directories stay out of Git; native changes belong in `modules/` and `plugins/`.

## Build and signing

EAS profiles: `development` includes the dev client, `preview` produces a compressed APK for direct installation, and `production` produces an AAB. Package IDs differ between profiles. Production keeps modern native-library packaging; version codes come from EAS remote versioning. OTA updates are disabled.

Configure `EXPO_PUBLIC_RPC_URL`, `EXPO_PUBLIC_ASSET_URL` and `EXPO_PUBLIC_EAS_PROJECT_ID` in the appropriate EAS environment before building. Every `EXPO_PUBLIC_*` value is embedded in the client. Backend DB/JWT/provider secrets stay on the server. Provider registrations must include the package ID and signing certificate of each distributed variant.

The manual Android production workflow builds on `main` in the `mobile-production` environment. Configure its `EXPO_TOKEN` secret and its `EXPO_PUBLIC_EAS_PROJECT_ID` and `ANDROID_UPLOAD_CERT_SHA256` variables. EAS must already have the linked project, the production signing credential and production environment variables. The workflow verifies the uploader's certificate and records the AAB digest and GitHub provenance. Store submission is a separate operation.

The production app uses the HTTPS host in `EXPO_PUBLIC_ASSET_URL` for Arena App Links under `/challenge/invite/`. On the deployed web host, set `FITAI_ANDROID_APP_LINKS_SHA256` to the colon-separated SHA-256 fingerprint of the Android app signing certificate. Use the Play app signing certificate for Play installs. Supply comma-separated fingerprints when both Play and directly signed installs should open links. Check the public `/.well-known/assetlinks.json` response and verify an invite on the signed Android build.

Set `EXPO_PUBLIC_ENABLE_OAUTH=1` once the server's mobile OAuth RPCs and the web provider callbacks are deployed and configured. For new registrations, apply `10-auth-otp-verification.sql` and release matching web, mobile and auth code together. The server issues a distinct single-use registration proof after OTP verification. Dev login shortcuts and browser E2E flows require verified accounts prepared in the test environment.

Local Gradle release builds use the generated template's debug signing key. CI APKs are compilation artifacts, not production-signed releases. The first production signing key must be retained for future updates; reuse a previous app's keystore only when updating that same application.

The source archive is controlled by the repository-root `.easignore`. Models and web ONNX/WASM assets are excluded. After any native build, inspect its artifact:

```sh
python scripts/check-android-artifact.py apps/mobile/android/app/build/outputs/apk/release/app-release.apk --output apps/mobile/android/app/build/outputs/apk/release/native-report.json
python scripts/check-mobile-release.py apps/mobile/android/app/build/outputs/apk/release/app-release.apk --variant preview --aapt "$ANDROID_HOME/build-tools/36.0.0/aapt"
```

The report includes APK bytes, SHA-256 and 16 KB checks. It cannot establish Play device-download size, runtime performance or AI accuracy.

## Native transport runtime check

This local harness uses synthetic generated RPCs through the production gateway proxy. It verifies the actual Android bridge, TLS trust, bearer metadata, UTF-8, 80 interactive bidi streams with cancellation, an early server error, SecureStore restore and SQLite draft cleanup. Production authentication, workout persistence and physical-device performance require separate acceptance tests.

In the backend repository, generate the Go contracts using its normal workflow, then keep this process running:

```sh
go run ./cmd/mobile-fixture -output /tmp -listen 127.0.0.1:8443 -ready /tmp/fitai-native-ready.json
```

The fixture writes only its public CA to disk; private keys remain in memory. Each restart creates a new CA, so rebuild the e2e app after restarting it. On the frontend, set `APP_VARIANT=e2e`, `EXPO_PUBLIC_RPC_URL=https://10.0.2.2:8443` and `FITAI_E2E_CA` to `caFile` from the readiness JSON. Prebuild, assemble a release APK, then run:

```sh
python scripts/check-mobile-release.py <e2e.apk> --variant e2e --aapt <sdk-aapt>
python scripts/run-mobile-native-check.py <e2e.apk> --adb <sdk-adb> --serial emulator-5562 --output <evidence-directory>
```

Use the actual ADB emulator serial; the runner refuses physical devices. On Windows, `aapt.exe` and `adb.exe` live under the Android SDK. The e2e variant has its own package and router root; its CA trusts only `10.0.2.2`, with plaintext disabled. It has no EAS release profile.

Before building a normal variant, unset `FITAI_E2E_CA`, set the intended `APP_VARIANT` and RPC origin, and run prebuild again. The plugin removes its owned CA/XML and manifest setting even without `--clean`. Run artifact isolation on the resulting APK; it rejects fixture code, the local CA and the wrong package. Android CI runs this check on its preview artifact.

For local UI checks, `FITAI_E2E_UI=1` uses the normal app router inside the isolated e2e package, with the same loopback-only CA. The fixture provides a synthetic seeded profile for onboarding. This UI-test APK is separate from the native transport harness expected by `--variant e2e`; it is not a distribution artifact. Unset both `FITAI_E2E_UI` and `FITAI_E2E_CA` for normal builds.

The Android UI reuses the web's Anybody/Atkinson fonts, design colors, mascot and Lucide icons. Native tabs replace the Home button menu; see [UI alignment and local verification limits](../../docs/MOBILE_UI_ALIGNMENT.md). The 30 MB initial-download target is advisory; implementation speed, straightforward code and working client features take priority over size-specific optimizations.

## Android push

Set `FITAI_GOOGLE_SERVICES_FILE` to the path of the Firebase **client** `google-services.json` for the current package variant, then prebuild and rebuild native code. In EAS, use a file-type environment variable; on CI, materialize the client config outside the source tree before prebuild. Config evaluation rejects service-account/private-key JSON and mismatched package IDs. Never put server FCM credentials in an `EXPO_PUBLIC_*` variable.

The app uses native FCM tokens directly with the generated NotificationService, not Expo Push Service. The backend must include `UnregisterDeviceToken` before registration is enabled. Users save push preferences, then explicitly grant Android permission/register the phone. Logout invalidates the device token; settings and taps are scoped to the signed-in account. A Firebase client config alone does not provide a production keystore or prove Google sign-in is configured.
