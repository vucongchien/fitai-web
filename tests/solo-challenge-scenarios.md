# Solo Challenge regression tests

- `component/solo-duel-submission.test.tsx` checks confirmation, retry after a failed or unconfirmed send, settlement when the stream misses the final update, and rejoining as a spectator without restarting the camera or submitting again.
- The same suite checks that Forfeit keeps the stream open, that Submit waits for the match record even after the terminal stream event, and that the countdown survives re-entry and late reports of a longer timeout.
- `component/duel-arena.test.tsx` checks one-click submission and verifies that the same score panel updates from submitted through settlement to the recorded result, without navigating or opening a dialog.
- `component/challenge-lobby.test.tsx` checks that an in-progress match switches to Watch Duel after the current player submits, stale arena cards clear, pending results refresh and link to the lobby, and a player can edit and publish a prefilled Community post.
- The lobby also verifies a restored match before showing its countdown and makes Find Match available for cancelled, completed, and forfeited matches even if the active-match lookup briefly returns the old record.
- A stale queue conflict cannot bring back a cancelled match when the player presses Find Match again.
- `unit/solo-referee-client.test.ts` checks how the transport reports failed and successful submission sends.
- `unit/solo-match-session-data.test.ts` checks parallel arena preparation and verifies that spectating a match or viewing a settled match does not create a new training plan.
