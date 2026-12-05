# Admin Brand Sponsored Posts & Engagement Stats Test Plan

## Table of Contents

1. [Overview](#overview)
2. [Unit Tests: ConnectRPC Service](#unit-tests-connectrpc-service)
3. [Component Tests: Admin Dashboard UI](#component-tests-admin-dashboard-ui)
4. [Verification Commands](#verification-commands)

## Overview

Covers the Admin Brand Sponsored Posts management interface powered by `AdminSocialService`:

- `AdminListBrandEngagementStats`
- `AdminListBrandSponsoredPostStats`

## Unit Tests: ConnectRPC Service

File: `tests/unit/admin-brand-stats-service.test.ts`

- **Brand engagement stats mapping & query forwarding**: Verifies trimmed search query, inclusive UTC start/end date `Timestamp` bounds, `sortBy`, pagination, and `bigint` to `number` conversion.
- **Invalid date range guard**: Ensures `fromDate > toDate` throws before invoking ConnectRPC.
- **Unconfigured RPC fallback**: Returns empty structured response when `FITAI_RPC_URL` is absent.
- **Sponsored post stats mapping**: Verifies summary totals (`totalPosts`, `totalReactions`, `totalComments`), `brandId`, `runningOnly`, `sortBy`, optional `endsAt`, and default labels when fields are empty.

## Component Tests: Admin Dashboard UI

File: `tests/component/admin-brand-promotions.test.tsx`

- **Overview to Sponsored Posts drill-down**: Loads Brand Overview rows, clicks `View Posts`, verifies `BrandSponsoredPostsPanel` queries with that `brandId`, renders campaign title/promo code/brand chip, toggles `Running Only`, and clears the brand filter back to all brands.
- **Empty state**: Displays "No brand stats found" when the backend returns zero brands.
- **Error state and retry**: Displays error message when RPC rejects and recovers cleanly upon clicking `Try again`.

## Verification Commands

```bash
pnpm test tests/unit/admin-brand-stats-service.test.ts tests/component/admin-brand-promotions.test.tsx
pnpm audit:skills
pnpm audit:comments
pnpm audit:i18n
pnpm typecheck
pnpm lint
```
