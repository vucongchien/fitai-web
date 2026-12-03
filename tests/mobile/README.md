# Mobile tests

- Native gRPC transport: UTF-8/binary, metadata, deadlines, cancellation, terminal status, bidi, early return and producer failures.
- Bridge doubles validate the TypeScript contract; they do not prove Android SDK or ingress interoperability.
- Auth sessions: refresh rotation, concurrent refresh, account cancellation, clock skew, foreground refresh, serialized secure storage and logout cleanup failures.
- Manual workout: durable intent before RPC, lost-response read-back, conflict detection, double taps, account changes, numeric validation and no automatic mutation replay.
- Conditional writes: use the distinct versioned RPC, fail closed on old servers, preserve unresolved intents and reconcile before an explicit retry. Different concurrent requests cannot share a success result.
- SQLite: reopen real persisted files, migrate older payloads, retain lossless versions, isolate account/session keys, serialize logout cleanup, reject pending-intent overwrites and ignore stale draft cleanup.
- Native test trust: restrict the local CA to the e2e package/emulator host, reject private keys, remove owned resources when switching variants and preserve unrelated network policies.
- Artifact isolation: validate package identity, reject UTF-8/UTF-16 fixture markers and obfuscated test CA resources in application APKs, and require both in the explicit e2e variant. Run `python -m unittest discover -s tests/mobile -p 'test_*.py'`.

Run: `pnpm exec vitest run tests/mobile`.

- Today's schedule: saved time zone across midnight, per-session date override, undated sessions excluded, stable time ordering without mutating contract messages, and UTC fallback for invalid zones. Native navigation, layouts and font scaling are checked separately on Android.

- Nutrition/progress: UTC inclusive date validation, calendar boundaries, explicit macro validation, confirmed meal IDs, unknown-write locks, definite rejection, duplicate taps and late replies after account cancellation. Fixtures are synthetic contract messages; they do not prove production nutrition or profile integration.
- Planned workouts: revalidate the pending plan, distinguish plan IDs from execution IDs, resume the same plan, preserve a different active workout, reconcile lost start replies without replaying, and cancel writes after account changes.
- Backend start compatibility: preserve `AlreadyExists` for an ended plan and do not replay a rejected start.
- Notifications: account-scoped generated RPCs, raw offset pagination with overlap deduplication, known mobile targets, check-in routing and rejection of external/admin/partner/malformed paths. Read acknowledgments are confirmed from the server; failed writes are never automatically replayed.
- Notification preferences: HH:MM validation, paired quiet hours, explicit false values, foreign-account rejection, edits preserved across background/failed reloads, explicit discard/reload, unknown-write locks and late replies after account cancellation. The current backend uses its server clock for quiet hours; account-time-zone scheduling and actual Android push registration/delivery remain separate work.
- Achievements/leaderboard: lossless int64 XP/coins, locked/unlocked badges, independent load failures instead of fabricated zeroes, and personal standing outside the top list. DOM adapters cover behavior; the local gRPC fixture provides synthetic data for native UI checks, not real rewards or production business evidence.
- CI gates: execute the workflow's actual status script for required/skipped/failed runtime jobs and missing change outputs; evaluate the constrained production branch condition against main, feature dispatch and PR contexts. Run with the artifact tests using `python -m unittest discover -s tests/mobile -p 'test_*.py'`.
- Manual set edits: captured versions, concurrent edits, AI-data preservation, durable unknown edit intents and different-version tap isolation.
- Workout UI covers set edits, draft reconciliation, stopping with a pain report, and retaining the report for retry when the workout is still active. The rest timer recomputes remaining time on foreground, restores the SQLite deadline, adds 10 seconds and clears the timer after skipping or ending.
- AI workout review validates edited numbers before the save, then sends the exercise order and edited prescription while preserving phases, measurement types and RPE.
- Workout parity covers selecting the joint and side, recording an injury after the server verifies the workout stopped, and extending the timed-set target without changing measured seconds. Result tests cover elapsed time, comparison to earlier workouts and matching a server record to the completed set.
- Arena results cover score shares and draw or forfeit outcomes. The portable roadmap renderer covers timed exercises, weights and Vietnamese PDF labels. Progress tests cover a goal outside the measured range.
- Schedule/check-in UI: only server-permitted move/removal options, unknown-answer lock, deferred-regeneration copy, begin double taps and resume-other-workout routing. These fixtures do not replace native/VPS acceptance.

- Onboarding: server-first seeding, narrow step requests, optional numbers, invalid measurements, real calendar/age boundaries, weekly-slot limits/overlap, and read-back confirmation including active injury details.
- Onboarding flow: duplicate taps, lost replies, explicit reconciliation/reload, account cancellation, incomplete setup, and separate acknowledgment of profile save versus plan creation. DOM adapters test behavior; native appearance and keyboard/scroll behavior require emulator/device checks.

- Community: HTTPS-only media, privacy input validation, deduplicated cursor pages, repeat-cursor termination, account-scoped generated RPCs and cancellation. Composer checks duplicate taps, missing/foreign acknowledgments, lost replies and late account replies. Conversation checks retained comment drafts across reply selection/failed reload and unconfirmed reaction locks. DOM adapters do not prove native appearance or backend persistence.
- Community notifications map supported post/profile/friends destinations; external/admin/partner/malformed targets remain rejected. Real PostgreSQL/gateway Social checks run separately through `vitest.local.config.mts`; see `tests/local/README.md`.

- Account entry: normalized email/Vietnamese phone, password confirmation, bounded OTP expiry, six digits including leading zeroes, resend cooldown, no verification bypass in the UI, missing/false reset proof, duplicate taps, lost registration/reset acknowledgments, account cancellation and confirmed password change. Generated fixtures test client behavior; delivery/provider configuration and backend OTP concurrency require separate checks.

- Manual workout builder: ordered deduplication of selected rep-based exercises, rejection of timed input, owned plan acknowledgments, preserved choices and no automatic creation replay. Injury management: account-scoped reads, report/recovery read-back, explicit recovery confirmation, foreign-history rejection and uncertain drafts retained after failed reload. Screen exit cancels pending writes and ignores late navigation.

- Coach lifecycle: a replacement job remains visible/cancellable while the old roadmap exists; completion refreshes the shared active-plan cache consumed by Home, Workout and Schedule.

- Timed sets: keep seconds separate from repetitions, reject mixed units, use the distinct timed versioned RPC, preserve drafts on older servers and verify duration on read-back.

- Arena/camera: account ownership, normalized invite codes, allowlisted pending links, latest-frame backpressure, terminal-control priority, calibration gaps and confirmed AI telemetry. Native inference quality and actual provider delivery require separate device/service acceptance.

- Form drafts: reopen SQLite with unsent/uncertain values, prevent mutation replay after restart, retain invalid numeric input verbatim, scope by account, preserve a different draft during stale cleanup and reject writes after logout cancellation.

- Native push lifecycle: durable ownership before enrollment, unregister compatibility probe, SDK rotation without token-fetch loops, account cancellation, explicit re-enable, partial cleanup markers, automatic session cleanup and stale logout rejection. Real FCM delivery is validated separately on the owned emulator.

- Core recovery/progress: typed referee snapshots, changed-rule/corrupt-counter rejection, reset of incomplete rep phases, no app-downtime counting, SQLite checkpoint reopen, account/session isolation and logout ordering. Measurement trends ignore invalid/missing values, retain date spacing, handle flat/single data and bound the plotted points; loaded-workout totals never claim full-history coverage. Native camera quality and physical process-kill recovery remain separate acceptance.

- Workout prescription: repeated exercises receive distinct set numbers across phases, duplicate records are counted once, and missing sets precede extras. The workout screen advances its suggestion and starts the exercise rest after confirmed read-back. Nutrition slot history validates route slots, filters entries, removes duplicates and orders records by timestamp.

- Custom prescriptions retain order and use reps or seconds according to the catalog. Activity totals and calorie charts filter UTC windows and deduplicate IDs. Arena shares only HTTPS origins and validates the retained invite path. The actual Android App Links association requires the signed production APK and web deployment.
