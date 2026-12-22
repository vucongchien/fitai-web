# Next session date scenarios

## Contents

- [Home next workout](#home-next-workout)
- [Roadmap next session](#roadmap-next-session)

## Home next workout

- A session scheduled on `2026-12-23` reads **Wed, Dec 23** whether the formatter runs in
  `America/Los_Angeles`, `UTC` or `Asia/Ho_Chi_Minh`; a calendar day never shifts by a zone.

## Roadmap next session

Covered in `unit/roadmap-page.mapper.test.ts` ("next session in the roadmap").

- Today 2026-12-22 with open coach sessions on Dec 20, 21 and 23: only **Dec 23** is next, in the
  current-week list and in the all-weeks schedule; missed days stay planned.
- An open session dated today stays next.
- Once every open session of the week is past, next moves to the following week.
