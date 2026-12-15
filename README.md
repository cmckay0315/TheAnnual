# The Annual

Eight two-man teams, double elimination, all season. Opening day (the four first-round matches) is at
The Plantation in Indio in January; the final is at Pine Valley in November.

Built from The Wager (`cmckay0315/Golf-Buddy`): same look, stack, GHIN golfer and course lookup,
handicap math, offline score queue and test setup. The team codes and commissioner-only admin come
from Big Stick / Ugly Sweater.

## How it works
- **Format:** two-man best ball, net match play. Course handicap = index × slope ÷ 113 + (rating − par),
  × the allowance (80% default), then strokes off the low man of the four. Handicaps freeze per match.
- **Bracket** (`lib/bracket.ts`): seeds 1 v 8, 4 v 5, 2 v 7, 3 v 6 on opening day; winners and losers
  brackets (14 matches); if the losers-bracket team wins the final, a deciding final is played.
  A team is out after two losses.
- **Commissioner** (`/commish`, PIN): players (GHIN or by hand), the eight teams and seeds (or a random
  draw), and each match's date, venue, course and tee, strokes, and a result override for a playoff
  after all square, a concession or a forfeit.
- **Scoring** (`/matches/[id]`): either team's 4-digit code lets a phone score all four players. Saves are
  queued on the phone and sent when there's signal. Once a match is decided it locks for teams.

## Hosting (Google, like Big Stick and Ugly Sweater)
Firebase App Hosting serves the app and deploys every push to `main`; Firestore holds the data.
1. Firebase console: new project, upgrade to **Blaze** (pay as you go; this app should stay at about $0).
2. **Firestore Database** → Create database (production mode). Rules are in `firestore.rules`.
3. **App Hosting** → Get started → connect GitHub `cmckay0315/TheAnnual`, live branch `main`,
   backend name `the-annual`.
4. Add three secrets to the backend: `COMMISSIONER_PIN`, `GHIN_EMAIL`, `GHIN_PASSWORD`
   in App Hosting → the-annual → Settings → Environment (type: Secret), then roll out again.
5. Check `https://theannual.web.app/api/health`: db ok, PIN and GHIN set.

**How it's served** (`theannual.web.app`): the pages are plain files (`scripts/build-static.sh`,
a Next static export) that `.github/workflows/deploy-hosting.yml` publishes to Firebase Hosting on
every push to main, in about a minute. Only `/api/**` (GHIN, scores, saving) is sent to the App Hosting
backend (Cloud Run service `the-annual`), which App Hosting rebuilds by itself; page changes don't wait
for it. The workflow uses the `FIREBASE_SERVICE_ACCOUNT` secret (needs Cloud Run Viewer), and the Cloud
Run service has `allUsers` as Cloud Run Invoker.

Local dev without Firebase: `LOCAL_STORE=1 npm run dev` (data in `.data/db.json`).

## Tests
- `npm run test:engine`: match play and bracket checks in `tests/engine`.
- `npm run test:e2e`: builds, serves on :3100 with a local store and PIN 2468, and runs
  `tests/e2e/*.js` on an iPhone 14 profile. Screenshots go to `tests/.shots`.
