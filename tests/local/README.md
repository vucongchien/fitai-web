# Local backend integration

Run `pnpm exec vitest run --config vitest.local.config.mts --maxWorkers=1` with the isolated local public gateway on `127.0.0.1:18000`. These specs are intentionally separate from the DOM unit-test configuration and fail if that backend is absent; they do not silently pass or use production credentials. `FITAI_LOCAL_RPC_URL` may specify the same loopback endpoint; other hosts/ports are rejected.

`social.spec.ts` creates two disposable local accounts and verifies persisted public/followers/private posts, authorization failures, cursor pagination, comments/replies, following and reactions, search and deletion through generated clients. Follow/reaction commands are debounced by the backend: the test sends each command once, then polls reads until the stored state converges. Acknowledgment alone is not treated as persistence.

The local backend uses the disposable `fitai_mobile_local_20261202` PostgreSQL database, its own Redis container, a loopback gateway and a test TLS edge for Android. Start Core and AI so the gateway can route Auth, Profile, Social and Nutrition RPCs. Use `EMAIL_PROVIDER=mock` and `SMS_PROVIDER=mock` for local AI startup. Wait for both services to become healthy before running the specs. The stack shares the existing test Kafka broker, so stop the owned local containers before starting backend suites that use the same consumer groups. Local environment files, disposable certificate keys, and binaries live under `scratch/` outside both repositories.

`account.spec.ts` sends two OTP confirmations concurrently and requires one successful response. Two concurrent registration requests using the resulting proof must also yield exactly one success. The spec rejects the OTP session token as registration proof and covers old/new password login, authenticated password change and one-time reset proof. It reads only the disposable account's OTP from the local database outbox.

`health.spec.ts` creates a disposable local account, waits for its real profile projection, then verifies injury report/recovery and account identity from PostgreSQL through generated ProfileService calls.

`nutrition.spec.ts` checks that reading meal times requires authentication, that a single edited time persists with the other times intact, and that a second athlete keeps their own schedule.
