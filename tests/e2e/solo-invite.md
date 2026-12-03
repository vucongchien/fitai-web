# Solo Invite browser check

Run against an isolated backend and frontend with PostgreSQL, Redis and Kafka.
Set `SOLO_INVITE_BASE_URL` to the frontend and `SOLO_INVITE_GATEWAY_URL` to the gateway.
Run `pnpm test:e2e --project=chromium tests/e2e/solo-invite.spec.ts`.

The check creates two disposable accounts. It opens the sender lobby on desktop,
uses fake camera input, opens the invitation signed out at a mobile viewport,
signs in from the invite, and verifies that the sender sees the same match
after leaving and reopening the lobby. The recipient sees the check-in
screen before the sender enters, and both then see the live scoreboard.
