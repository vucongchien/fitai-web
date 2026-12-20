# Solo Challenge regression tests

## Contents

- [Submit and view results](#submit-and-view-results)
- [Lobby and session recovery](#lobby-and-session-recovery)

## Submit and view results

- `component/solo-duel-submission.test.tsx` checks confirmation, retry after a failed or unconfirmed send, settlement when the stream misses the final update, and rejoining as a spectator without restarting the camera or submitting again.
- The same suite checks that Forfeit keeps the stream open, that Submit waits for the match record even after the terminal stream event, and that the countdown survives re-entry and late reports of a longer timeout.
- `component/duel-arena.test.tsx` checks one-click submission, a disabled button while sending and a retry if unconfirmed. A confirmed submission, settlement or recorded outcome redirects to the match result page.
- `component/challenge-lobby.test.tsx` checks that only submitted scores appear while waiting, including a recorded zero. Provisional scores, form, elapsed time and sharing stay hidden until confirmed. When both players submit, the page refreshes every three seconds until the official outcome replaces the pending view. It then stops refreshing and enables sharing.

## Lobby and session recovery

- `unit/solo-match-session-data.test.ts` and `component/challenge-lobby.test.tsx` verify that a temporary service outage or timeout triggers automatic retries. A missing match stops retries.
- `component/challenge-lobby.test.tsx` checks that a submitted player's lobby links directly to the result, stale arena cards clear and a player can edit and publish a prefilled Community post.
- The lobby also verifies a restored match before showing its countdown and makes Find Match available for cancelled, completed, and forfeited matches even if the active-match lookup briefly returns the old record.
- A stale queue conflict cannot bring back a cancelled match when the player presses Find Match again.
- `unit/solo-referee-client.test.ts` checks how the transport reports failed and successful submission sends.
- `unit/solo-match-session-data.test.ts` checks parallel arena preparation and verifies that spectating a match or viewing a settled match does not create a new training plan.
- `component/solo-unfinished-workout.test.tsx` checks that an unrelated open workout replaces the lobby with the Continue/Cancel banner, while the current match's own session does not.
- `unit/solo-match-session-data.test.ts` checks that the arena reports a workout opened before the match, and that re-entering a match reuses the open session's plan id.
- `component/active-session-conflict-slot.test.tsx` checks that the roadmap shows the open workout on a plain visit, without the conflict link, and stays quiet during a duel.
- `unit/cancel-active-session-action.test.ts` checks that cancelling a workout that already ended counts as done instead of leaving the user stuck on an error.
