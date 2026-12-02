# Local backend integration

Run `pnpm exec vitest run --config vitest.local.config.mts --maxWorkers=1` with the isolated local public gateway on `127.0.0.1:18000`. These specs are intentionally separate from the DOM unit-test configuration and fail if that backend is absent; they do not silently pass or use production credentials. `FITAI_LOCAL_RPC_URL` may specify the same loopback endpoint; other hosts/ports are rejected.

`social.spec.ts` creates two disposable local accounts and verifies persisted public/followers/private posts, authorization failures, cursor pagination, comments/replies, following and reactions, search and deletion through generated clients. Follow/reaction commands are debounced by the backend: the test sends each command once, then polls reads until the stored state converges. Acknowledgment alone is not treated as persistence.

The manually prepared backend uses a separate `fitai_mobile_local_20261202` PostgreSQL database, its own Redis container, local-only gateway/Core ports, and an isolated test TLS edge for Android. It shares the existing test Kafka broker; never run it alongside module tests that consume the same groups. Stop only containers labeled `fitai.owner=mobile-local-20261202` before running repository-wide backend checks. Local environment files, disposable certificate keys and binaries stay outside both repositories in `scratch/fitai-mobile-social`.

`account.spec.ts` uses its own `mobile-account-<UUID>@example.invalid` account to verify OTP, registration, old/new password login, authenticated password change and one-time reset proof through generated clients. It reads only that synthetic account's OTP from the disposable local database outbox via Docker; no provider delivery or production data is used. This confirms sequential one-time use, not concurrency protection or server-side registration proof binding.

`health.spec.ts` creates a disposable local account, waits for its real profile projection, then verifies injury report/recovery and account identity from PostgreSQL through generated ProfileService calls.
