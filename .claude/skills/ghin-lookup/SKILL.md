---
name: ghin-lookup
description: Look up golfers and handicap indexes on GHIN, and debug The Wager's GHIN golfer search (the "Look up on GHIN" panel, handicap refresh on Play again). Use when GHIN search returns errors or no results, when checking the GHIN login, or when someone wants a golfer's GHIN number or current index.
---

# GHIN golfer lookup

The Wager finds golfers by name and state (never by GHIN number, since people don't remember theirs) and refreshes saved golfers' indexes by GHIN number.

## How it works

- `lib/ghin.ts` wraps the `@spicygolf/ghin` client (version pinned in `package.json`). It is the only code that talks to GHIN.
- GHIN has no public API. The client logs in the way the GHIN mobile app does: it fetches a Firebase installation token for the `ghin-mobile-app` project, then POSTs `golfer_login.json` with `{ token, user: { email_or_ghin, password } }`. Do not hand-roll this; GHIN changes it, and the library tracks those changes.
- Login comes from `GHIN_EMAIL` (or `GHIN_USERNAME`) and `GHIN_PASSWORD`. In production these are secrets on the Firebase App Hosting backend (Settings → Environment), and they are the app owner's own GHIN.com login.
- Routes:
  - `GET /api/ghin/search?lastName=&firstName=&state=NC` → `{ golfers: [{ ghinNumber, firstName, lastName, handicapIndex, club, state }] }`
  - `GET /api/ghin/golfers?ghin=123,456` → same shape, at most 10 numbers (used by Play again and saved golfers)
  - Errors come back as `{ error, code }` with `code` one of `not_configured` (503), `auth_failed` (502), `unavailable` (502). The UI shows `error` as is.
- Plus handicaps arrive as strings like `"+1.2"`; `parseHandicap` turns them into `-1.2`, and the UI shows them as `+1.2`. `null` means no index (GHIN "NH"/"WD").
- GHIN returns one row per club membership. `dedupe` keeps one per GHIN number, preferring the home club.
- Golfer search parameters are undocumented, and GHIN answers a wrongly shaped request with zero rows, not an error. `searchGolfers` therefore tries several request shapes in order and keeps the first that returns anyone: `/golfers.json` with `from_ghin=true&sorting_criteria=full_name` and `state=NC` (the shape GHIN's website appears to use), then `/golfers/search.json` with `state=NC`, then with `state=US-NC`, then the same searches by last name only, filtered locally by first-name prefix so "Chris" still finds "Christopher". An auth error stops it at once.
- **Debugging empty results:** open `/api/ghin/search?lastName=McKay&firstName=Chris&state=NC&debug=1` on the deployed site. The JSON lists every attempt with its parameters and outcome (`N row(s)` or the GHIN error). The same trace is logged to the App Hosting logs (`GHIN golfer search found nobody`) whenever a search comes back empty. Once you know which shape works, move it to the front of `golferSearchAttempts`.

## Check it from the command line

Run from the repo root after `npm install`. The script reads `GHIN_EMAIL`/`GHIN_PASSWORD` from the environment, `.env.local` or `.env`.

```bash
node .claude/skills/ghin-lookup/scripts/search-golfers.mjs --last McKay --first Chris --state NC
node .claude/skills/ghin-lookup/scripts/search-golfers.mjs --ghin 1234567,7654321
node .claude/skills/ghin-lookup/scripts/search-golfers.mjs --last McKay --state NC --raw   # full GHIN rows
```

It makes the same requests as `lib/ghin.ts`. Exit code 2 means credentials are missing, 1 means GHIN returned an error (the message says which kind).

## Troubleshooting

Start with `/api/health` on the deployed site: it tries a real GHIN login both ways and shows GHIN's reply and checks on the stored email/password (never the values).


| Symptom | Likely cause | Fix |
|---|---|---|
| "GHIN login is not set up on the server" | Secrets missing on the backend | Add `GHIN_EMAIL` and `GHIN_PASSWORD` in App Hosting → the-annual → Settings → Environment, then create a rollout |
| "GHIN rejected the server login" (anything else) | Wrong password, or the GHIN account needs re-verifying on ghin.com | Log in at ghin.com with the same login; fix the env vars; redeploy |
| "GHIN rejected the server login" and `/api/health?ghin=1` shows `"Invalid token"` | GHIN rejects the session token from the library's single built-in device id (seen Nov 2026) | Already handled: `lib/ghin-session.ts` logs in with a fresh Firebase installation id per login and hands the token to the client. Check `/api/health?ghin=1`: `freshSession` should say `found … courses` |
| `NetworkError … fetch failed` from the script | The machine can't reach `api2.ghin.com` (sandboxes with network policies block it) | Run from a machine with open internet, or allow `api2.ghin.com` and `firebaseinstallations.googleapis.com` |
| Search finds nobody | GHIN ignores a parameter shape and returns zero rows | Open the `debug=1` URL above and see which attempts return rows; reorder or fix `golferSearchAttempts` in `lib/ghin.ts` |
| Schema/validation errors after GHIN changes something | Library is out of date | `npm view @spicygolf/ghin version`; bump the pinned version and re-run the script |

## Terms

The `@spicygolf/ghin` README notes that GHIN API use is governed by USGA terms. This app uses one golfer's own login for a private group. Keep it that way: no bulk scraping, and no exposing the login to the browser. The login lives only in server env vars.
