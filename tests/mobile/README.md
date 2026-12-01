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
- Workout UI: edit values come from stored sets; explicit draft discard retains server data; version conflicts preserve inputs; uncertain edits expose reconciliation; rest reminders recompute deadlines on foreground.
- Schedule/check-in UI: only server-permitted move/removal options, unknown-answer lock, deferred-regeneration copy, begin double taps and resume-other-workout routing. These fixtures do not replace native/VPS acceptance.

- Onboarding: server-first seeding, narrow step requests, optional numbers, invalid measurements, real calendar/age boundaries, weekly-slot limits/overlap, and read-back confirmation including active injury details.
- Onboarding flow: duplicate taps, lost replies, explicit reconciliation/reload, account cancellation, incomplete setup, and separate acknowledgment of profile save versus plan creation. DOM adapters test behavior; native appearance and keyboard/scroll behavior require emulator/device checks.
