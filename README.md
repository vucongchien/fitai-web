# FITAI Frontend

Next.js frontend theo feature boundary tại `src/`; ứng dụng Android React Native + Expo đang được phát triển riêng tại `apps/mobile/` trong cùng pnpm workspace.

## Chạy local

```bash
pnpm install
pnpm dev
```

Các kiểm tra nền tảng:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm exec vitest run --coverage
pnpm build
```

## Test & Coverage

- Chạy báo cáo coverage: `pnpm exec vitest run --coverage` (cấu hình trong `vitest.config.mts`, loại trừ protobuf gen, web workers và server adapters).
- Snapshot coverage hiện tại: **62.98% Lines** | **61.96% Statements** | **56.76% Functions** | **58.71% Branches**.

## Cấu trúc

```text
src/
  app/                    # route, layout, Server Component composition
  features/               # domain/application/components/validation theo feature
  shared/
    api/                  # ConnectRPC transport + Proto generated client
    design-system/        # semantic tokens và contract giao diện
    http/                 # hạ tầng HTTP dùng chung
    lib/                  # utility thuần
    observability/        # tracing/logging
    ui/                   # primitive/component dùng chung, không chứa business rule
  types/
tests/
```

Mobile dùng lại các hợp đồng Protobuf tại `src/shared/api/gen/` và logic TypeScript thuần phù hợp; UI, đăng nhập thiết bị và camera có adapter riêng. Phạm vi đầy đủ và tiêu chí nghiệm thu ở [docs/MOBILE_ACCEPTANCE.md](docs/MOBILE_ACCEPTANCE.md).
