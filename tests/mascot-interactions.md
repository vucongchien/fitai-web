# FITAI logo and mascot interactions

## Contents

- [Logo and SVG](#logo-and-svg)
- [Progress, workouts and challenges](#progress-workouts-and-challenges)
- [Notifications](#notifications)

## Logo and SVG

`component/landing-page.test.tsx` checks the header and footer links, their destination,
disabled dragging and selection, and the pointer behavior of the logo and consultation mascot.
In a desktop and mobile browser, open `/guides` and drag from the icon and the FITAI lettering.
Neither gesture should start a drag or highlight text. Click or tap each part separately and
verify navigation to `/`. Repeat with the focused link and Enter.

## Progress, workouts and challenges

`component/nutrition-view.test.tsx` checks each stage of the shared progress ring.
`component/workout-completion-rewards.test.tsx` checks that the animated sprite ignores
pointer input and selection even while rewards are loading. `component/challenge-lobby.test.tsx`
checks the static mascot after the victory sprite is replaced by the defeat view.
All three image types must disable native dragging.

## Notifications

`unit/toast-ding.test.tsx` and `component/achievement-celebration.test.tsx` check that the
notification artwork ignores pointer input, selection and dragging. The toast still supports
keyboard activation and swipe dismissal, and the achievement buttons open or dismiss the notice.
