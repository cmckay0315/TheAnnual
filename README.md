# The Annual

Season-long team best ball. The commissioner sets up the roster and events; each group scores its own
card with a 4-digit team code; finished events feed the season standings.

Built from The Wager (`cmckay0315/Golf-Buddy`): same look, stack, GHIN golfer and course lookup,
handicap math, offline score queue and test setup. The Big Stick / Ugly Sweater pattern of team codes
and a commissioner-only admin carries over too.

## How it works
- **Season** (`/commish`): players (GHIN search or by hand, one-tap index refresh), points by place
  (default 100, 80, 65, 55, …), and optional best-N-events.
- **Event** (`/commish/events/[id]`): date, course and tee from GHIN (or typed in), best 1 or best 2
  net balls, handicap allowance (default 85%), teams (by hand or random), and status
  Upcoming → Live → Final.
- **Handicaps are frozen per event.** Course handicap = index × slope ÷ 113 + (rating − par), then the
  allowance. Editing teams or the course recalculates from the frozen index; "From roster" pulls the
  latest. Each player's "plays off" can be overridden.
- **Scoring** (`/events/[id]` → Our card): pick the team, enter its code, tap a hole. Saves are queued
  on the phone and sent when there's signal. Final locks group scoring; the commissioner can still fix.
- **Standings**: only Final events count. Tied teams split the points for the places they cover;
  every player on a team gets the team's points.

## Setup
Env vars are in `.env.example`: `COMMISSIONER_PIN`, Firebase Admin (Firestore) and the GHIN login.
`/api/health` checks them. For local dev without Firebase: `LOCAL_STORE=1 npm run dev` (data in
`.data/db.json`; with no PIN set, local mode lets anyone in as commissioner).

## Tests
- `npm run test:engine`: scoring and standings checks in `tests/engine`.
- `npm run test:e2e`: builds, serves on :3100 with a local store and PIN 2468, and runs
  `tests/e2e/*.js` on an iPhone 14 profile. Screenshots go to `tests/.shots`.
