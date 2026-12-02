# i18n Unit Test Scenarios

## Table of Contents

1. [`i18n-config.test.ts`](./i18n-config.test.ts) — Locale resolution, namespace dynamic loading, and dictionary key parity
2. [`language-switcher-row.test.tsx`](./language-switcher-row.test.tsx) — Settings language switcher UI interaction and error handling

## Detailed Scenarios

### 1. `i18n-config.test.ts`

- Validates `isAppLocale` accepts only supported locale codes (`vi`, `en`).
- Validates `matchAcceptLanguage` respects quality weights (`q=`) and regional BCP 47 tags (`en-US`, `vi-VN`).
- Validates `resolveLocale` priority order: cookie > `Accept-Language` > default (`vi`).
- Validates `loadNamespaceMessages` loads only the requested namespaces for the selected locale.
- Validates all namespaces (`common`, `settings`) have identical nested key structures across `vi` and `en`.

### 2. `language-switcher-row.test.tsx`

- Renders active locale with `aria-pressed="true"` and localized labels.
- Calls `setLocaleAction("en")`, updates `document.documentElement.lang`, and triggers `router.refresh()` when switching from `vi` to `en`.
- Skips calling `setLocaleAction` when clicking the already active locale.
- Displays an accessible error alert when `setLocaleAction` fails.
