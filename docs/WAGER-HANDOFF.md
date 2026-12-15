# Handoff: what we learned building The Wager

For the Claude session starting **the season-long tournament app**. Read this first. It covers who you're
working with, how they like to work, the look, and what to reuse from this repo (`cmckay0315/Golf-Buddy`,
the app called **The Wager**). The Big Stick app's look is folded into the style section below.

---

## 1. Working with Chris

Chris owns the app and plays golf with it every week. He tests on his iPhone, mostly from the course,
and usually has no computer with him.

**How he wants answers**
- Short and direct. Lead with what changed or what's true. No preamble, no recaps, no option surveys.
- **Very few questions.** Pick the obvious default, build it, and say what you picked. Ask only when
  the answer really changes the build, and then one or two questions, never a list. He will tell you
  when you're asking too much ("You are giving me fucking Headache with all your fucking questions").
- He swears. Don't mirror it and don't flinch. Just fix the thing.
- When he says "let's discuss", give a short plan with a recommendation, then wait for "go".

**How he wants work done**
- **Small asks get small changes.** "Slightly smaller font and less empty space" means exactly that,
  not a redesign. The worst session we had came from over-rotating: I turned roomy cards into
  cramped pill rows with no headings. He called it "gauche… zero taste". If you're unsure, change less.
- **Show a screenshot before any big layout change goes live.** Take it with Playwright at iPhone 14
  size and send it into the chat.
- **Push straight to live** (`main`, which Vercel deploys) once the tests pass. He dropped the
  preview-branch step on purpose. Keep a note of the last good commit so you can roll back.
- **Never push with a failing test.** This happened twice when a push was chained after `tail`/`grep`
  without checking the result. Gate the push on the pass line, e.g.
  `echo "$out" | grep -q "N/N browser tests passed" && git push`.
- For a small, looks-only change, run just the tests for that screen (about a minute). Run the full
  suite for features, money or scoring changes. Every full build plus test run takes 5–8 minutes,
  and he notices when things drag.
- Game rules come from his group mid-round ("my partner says take 9 in baseball needs 2 gross").
  Make the change, add a check for it, push, and say in one line what the rule is now.
- Never put his email or other personal details in anything sent to an outside service.

---

## 2. The look (The Wager / Big Stick)

The style is a classic printed scorecard: parchment, forest green and brass.

- **Background:** parchment, `hsl(43 40% 89%)`. **Cards:** lighter cream, `hsl(43 52% 94%)`, with a thin
  tan border, `hsl(41 30% 76%)`, and rounded corners (`rounded-2xl`).
- **Primary:** forest green, `hsl(132 21% 23%)`. **Text:** near-black green, `hsl(125 15% 14%)`.
- **Brass / gold:** `hsl(37 36% 46%)` for accents, stroke dots and the ◆ ornament.
  **Gold-soft:** `hsl(41 50% 86%)` for highlights.
- **Positive** (money won): `hsl(132 35% 30%)`. **Destructive:** `hsl(7 59% 41%)`.
- **Fonts:** Playfair Display for headings and big numbers (`font-display`), Inter for everything
  else. Numbers use tabular figures.
- **Team colors:** Blue `#2563eb` vs Orange `#ea580c`, then green, pink and purple for more players.
- **Scorecard conventions:** circle for birdie, double circle for eagle, square for bogey, double
  square for double bogey or worse, gold dots for handicap strokes.
- **Density:** compact but not crammed. Section titles stay. Tap targets stay big, around 44px or more.
  It has to work one-handed in sunlight.
- Mobile first, installed to the home screen as a PWA. Watch the iPhone keyboard: The Wager sizes
  search panels to `visualViewport` (`components/setup/keyboard-panel.tsx`) and uses
  `type="search"` to avoid the AutoFill Contact bar.

The colors live as CSS variables in `app/globals.css` and Tailwind tokens in `tailwind.config.ts`.
Copy both files to start.

---

## 3. Stack and setup

- **Next.js 14** (App Router) + TypeScript + Tailwind + small Radix/shadcn-style UI pieces
  (`components/ui`), with `lucide-react` icons and `next-pwa`.
- **Firebase:** Firestore through the Admin SDK in API routes (`lib/firebase-admin.ts`), and the
  client SDK for sign-in (`lib/firebase-client.ts`, `components/auth-provider.tsx`). Google and
  Phone sign-in are set up; Apple is waiting on an Apple Developer account. See `docs/accounts-setup.md`.
- **Vercel** hosts it. The live URL is https://the-wager-app.vercel.app, and `main` deploys on push.
- **Environment variables** are listed in `.env.example`: Firebase admin and client, `GHIN_EMAIL` and
  `GHIN_PASSWORD` (Chris's own GHIN.com login), and an optional `GEMINI_API_KEY` for scorecard scanning.
  A new app needs its own Firebase project, or at least new collections, and the same GHIN login.
- **Cloud sessions:** you run in a fresh container with no secrets, so the GHIN and Firebase calls
  can't be tested live from there. Mock the API in browser tests.

---

## 4. What to reuse (paths in this repo)

**Handicaps and courses** (the most valuable part; reuse it as is)
- `lib/handicap.ts`: course handicap from index, slope, rating and par; strokes on a hole from
  stroke index; net score; playing handicaps off the low man; the handicap allowance percentage.
- `lib/ghin.ts` + `app/api/ghin/*`: golfer search by name and state, and index refresh by GHIN
  number. GHIN has no public API; it goes through `@spicygolf/ghin`, pinned in `package.json`. See the
  skill `.claude/skills/ghin-lookup/SKILL.md`, which has a debug URL and a CLI script.
- `app/api/courses/*`: course search with tees, rating, slope, pars and stroke indexes from GHIN,
  plus scorecard photo scanning (`lib/scorecard-scan.ts`, using Gemini). See the skill
  `.claude/skills/course-lookup/SKILL.md`.
- `lib/ghin-post.ts`: the adjusted gross score each player posts (net double bogey cap), used by
  "Post to GHIN".

**Scoring UI**
- `components/scoring/score-sheet.tsx` (a bottom sheet with a stepper for each player) plus
  `components/scoring/peek-bar.tsx`. Saving closes the sheet to the bar right away and sends in the
  background.
- `lib/pending-holes.ts`: offline-first. Every hole is queued on the phone and replayed in order
  once there's signal. Sends are serialized per round. Courses have bad reception, so keep this.
- `components/scorecard.tsx`: the live nine-hole card, with score marks, stroke dots, team rows,
  match rows and the skins row. `components/printed-scorecard.tsx` is the shareable "printed" card
  image (built with `html-to-image`).
- Shotgun starts, 9-hole rounds and sudden death live in `lib/nine.ts` (`playOrder`) and
  `components/scoring/game.ts` (`roundHoles`, `holesPlayedFor`, `firstOpenHole`).

**Game math** (`lib/game-engines/*`, each with checks in `tests/engine`)
- nassau (singles, 2v2 best ball, 4v4 best 1 or best 2, presses, Aloha), match, skins (with
  carry-overs), baseball, wolf, hammer, sixes, snake, junk and scramble. Money comes from
  `lib/round-money.ts`, settle-up pairs from `lib/head-to-head.ts` and `lib/settle.ts`, and Venmo
  links from `lib/venmo.ts`.

**Accounts and sharing**
- Claiming a player spot (`components/claim-banner.tsx`), edit keys for scoring links
  (`lib/edit-keys.ts`, `lib/access.ts`), and a round summary cached on each game doc for a fast
  home list (`lib/round-summary.ts`).

---

## 5. Tests (copy this setup)

- `npm run test:engine`: tsx scripts in `tests/engine/*.ts`, plain `node:assert`. Add one for every
  rule.
- `npm run test:e2e`: `scripts/test-e2e.mjs` builds the app, serves it on :3100, and runs each
  `tests/e2e/*.js` Playwright script on an iPhone 14 profile with the API mocked through
  `page.route`. Screenshots go to `tests/.shots`. Pass names to run a few:
  `node scripts/test-e2e.mjs scramble-e2e solo-e2e`.
- Gotchas we hit:
  - React state can wipe a filled input right after the sheet opens. Retry `fill` until the value sticks.
  - `getByLabel(/ score$/)` also matches "Raise X's score". Use `input[aria-label$=" score"]`.
  - Mocked routes don't save anything unless the test writes it into its fake game.

---

## 6. Things that went wrong (don't repeat)

- **Over-designing a small ask.** See section 1. Change less and show it first.
- **Pushing a red build** by chaining `git push` after a pipe that hid the failure.
- **Writing a test with impossible golf in it.** A par 3 scored 3 with 3 putts means reaching the
  green in zero shots. Sanity-check test data like a golfer would.
- **Wrong default states.** The 4 v 4 card was blank on Chris's phone because his phone hadn't
  "picked a group". Use what you already know (he's linked to a player, so use that player's team)
  before asking, and check the screen in the state a real user lands in, not just the state the
  test sets up.
- **Voice scoring** was built and then removed. It was unreliable on the course, so don't bring it back
  unless asked.
- The git server refuses tag pushes (HTTP 403). Use a commit hash as the rollback point.

---

## 7. Ideas for the tournament app (starting point, not decided)

These are my suggestions; confirm them with Chris before building.

- **The season:** players, events (date, course, tees, format), and a standings table across the
  year. Points per event, or season-long money, are both open.
- **Each event reuses The Wager's round flow:** course from GHIN, handicaps from GHIN at event time,
  the score sheet, offline queue and scorecard.
- **Handicaps should be frozen per event.** Store each player's index and course handicap on the
  event, so standings don't shift when GHIN updates.
- **Standings:** points by finish, ties split, best N of M events, plus a season page per player
  with rounds, averages and wins.
- **Roles:** a commissioner who sets up events and fixes scores; players score their own group.
- **Start small.** Players, one event, scoring and standings, then iterate with Chris on the course.
