# Mobile notifications and achievements — 02/12/2026

## Implemented

- Notification inbox over the generated native gRPC `NotificationService`: pages of 20, pull to refresh, overlap deduplication, individual and server-side mark-all read acknowledgment. The app does not turn an unsuccessful write into a local success or automatically replay it.
- Translation of supported web notification destinations to mobile routes, including plan versus execution IDs, summaries and check-ins. External URLs, admin/partner paths and malformed/unimplemented targets remain inert; the full message stays readable. Community/challenge destinations will need their own routes when those features land.
- Notification channel preferences and paired HH:MM quiet hours. Edits survive background refresh and failed explicit reloads. Reload/discard is explicit; unknown writes remain locked until a successful fresh read. Late replies after account cancellation do not acknowledge a new session. This is a full settings replacement through the existing contract, not a versioned multi-device settings merge.
- Achievements show real generated XP/streak/wallet/badge responses, locked/unlocked status and server totals. Int64 XP/coins stay as bigint/string. Independent request failures remain errors rather than fabricated zeroes.
- The top-50 XP leaderboard also displays the caller's personal standing even when it lies outside the top list. No total participant count is invented from the returned top list.
- The new routes are protected, with entry points from Home/Profile. They reuse the mobile/web font and color tokens and virtualized native lists; no new runtime dependencies or protocol changes.

## Automated evidence

`pnpm exec vitest run tests/mobile --maxWorkers=2`: **179 tests / 14 files passed**. New cases cover destination validation, pagination/cancellation/account cache keys, settings writes/reload behavior, lossless amounts, error/empty separation and personal standing. `pnpm typecheck:mobile`, `pnpm audit:mobile` (80 files) and narrow oxlint/format checks also passed.

Behavioral UI tests use DOM adapters and synthetic generated messages. The backend's loopback native fixture supplies a 23-message inbox, channel settings and representative achievements for Android UI validation. These do not prove production notification storage or earned rewards.

Backend fixture checkpoint `2c2b27807c2f53231aeded02c1b24e886eebf278`: `make test-module MODULE=gateway` passed 124 tests; `make test-all` passed 3,076 tests with Docker/race and no cached test results. Final `make lint` passed all 19 configured linters, as did `buf lint proto` and `buf breaking proto --against <baseline>`. Tested snapshot fixture hashes match the committed source. `pnpm proto:check` confirms all 75 generated files match this exact pin; no protobuf schema changed.

## Android runtime evidence

Release/R8 arm64 UI fixture built in 11m10s and ran on the owned API 35 x86_64 emulator using ARM translation. Observed through actual native gRPC/TLS:

- Individual read acknowledgment, server-side mark-all and a second page containing messages 21–23 already marked read.
- XP/streak, locked/unlocked badges, personal rank 53 outside the top list and exact FitCoins `9007199254740993` on Hermes.
- Native channel switches saved successfully; email remained enabled after leaving/reopening the screen. Invalid `25:00` was rejected; explicit reload restored saved `22:00`.
- Preference layout remained readable at font scale 1.3 with dark system mode while the app retained its configured light theme. Test settings were restored to font scale 1.0/day mode.

Stable PNG/XML captures are under `scratch/fitai-mobile-activity`: `notifications-read`, `notifications-page2`, `achievements-badges`, `leaderboard`, `notification-preferences-saved`, `notification-preferences-invalid` and `notification-preferences-large-font`. Initial captures taken during navigation transitions were discarded; the harness now waits for a UI dump and verifies the expected screen title before capture.

Cold emulator boot initially showed Google Play services/System UI dialogs, which were dismissed before FITAI checks. This is not evidence of physical-device stability or performance. Font/theme configuration changes recreated the activity: authentication restored, while navigation returned to Home. Navigation/unsent-form restoration across activity recreation remains incomplete.

The preview build and final staged pipeline results are recorded separately in `scratch/fitai-mobile-activity/validation.txt`; the e2e UI APK is not a distribution artifact.

## CI changes

Contract-pin and caller-workflow changes trigger both Android build and native runtime checks. The reusable workflow now builds an isolated x86_64 e2e harness, checks its test-only identity/trust, starts the pinned backend fixture and exercises native TLS/bidi/cancellation/SecureStore/SQLite on an API 35 emulator. The final gate requires successful native build and runtime jobs when those paths changed; it rejects missing detection outputs and unexpected skips. Production web deploy remains limited to main, including manual dispatch; feature-branch CI does not select that job.

Preview CI reads the public `MOBILE_PREVIEW_RPC_URL` repository variable and rejects missing/non-origin/insecure values before compilation. This is a public gateway URL, not a credential. The local precommit runner caps Vitest at two workers and reports process errors when no test diagnostics are available. No test selection or check is disabled by this limit. Workflow syntax/guard tests and actual hosted-run outcomes are recorded in the checkpoint report; adding the workflow alone is not evidence that cloud runtime passed.

## Limits retained

Android push permission, FCM device registration, token lifecycle/revocation and real delivery are not connected yet. Changing the server-side push preference does not establish delivery on this device. Email/SMS delivery likewise depends on existing server providers.

The existing notification dispatcher evaluates quiet hours against its server clock; the contract carries no time-zone field. The UI does not claim phone/account-zone scheduling. Account-zone quiet hours need an explicit backend/contract change rather than a hidden client-side conversion that would change existing settings.

Community/challenges, provider login/recovery, camera/AI/referee recovery, durable unsent forms, signed release and the remaining client parity in `MOBILE_ACCEPTANCE.md` are still in scope. The VPS has trusted HTTPS/H2, but the current gateway/Core must still be rolled forward and the authenticated mobile flows accepted before production readiness is claimed.
