# Push permission scenarios

## Contents

- [Registration state](#registration-state)
- [Settings switch](#settings-switch)
- [Offer after a workout](#offer-after-a-workout)

## Registration state

`unit/push-registration.test.tsx`: no dialog on load, a closed dialog is not a refusal, a failed
service worker reports an error, and changes in browser settings are picked up.

## Settings switch

`component/notification-settings-section.test.tsx`: the switch is on only with both account
preference and a registered device. A refusal never writes to the account, and channels changed
while the dialog is open are kept.

## Offer after a workout

`component/workout-push-offer.test.tsx`: the button opens the dialog, "Not now" hides the card for
14 days, and it stays hidden for accounts that turned push off.
