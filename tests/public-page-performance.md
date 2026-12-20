# Public page regression tests

## Contents

- [Landing and accessibility](#landing-and-accessibility)
- [Routing](#routing)
- [Production build](#production-build)

## Landing and accessibility

- `component/landing-page.test.tsx` checks that both gallery images use responsive Next.js sources and moving the slider changes the reveal position. Like and Comments include their visible counts in the accessible names.
- `component/social/reaction-labels.test.tsx` checks a zero count, a confirmed abbreviated count, the change from Like to Unlike and the comment callback.

## Routing

- `unit/public-route-matcher.test.ts` checks that only the exact robots file skips the proxy among the tested paths. Similar paths and private screens retain their routing checks.

## Production build

Build both revisions using the same Next.js settings. Compare the first load of the landing page, Lab, Guides and login in Chrome with a clean cache. Verify page titles, status codes, keyboard interaction, optimized image responses, font loading and layout stability. Confirm that application pages still load the app stylesheet and the shared controls remain styled. Check the network log for speculative requests on the public pages. Compare Lighthouse transfer sizes separately from simulated timing scores.
