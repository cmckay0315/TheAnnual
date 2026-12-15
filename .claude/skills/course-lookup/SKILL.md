---
name: course-lookup
description: Find a golf course's tees, course rating, slope, hole pars and stroke indexes (the scorecard "handicap" row) from GHIN, and debug The Wager's course search and hole layouts. Use when course search fails or returns nothing, when a tee is missing, when strokes seem to land on the wrong holes, or when someone needs a course's rating/slope/stroke indexes.
---

# Course lookup

Handicap strokes are given on the hardest holes first, ranked by the scorecard's handicap row (stroke index). If a game uses the wrong order, strokes land on the wrong holes and the payouts are wrong. So a course in The Wager is more than rating, slope and par: it has a tee and an 18-hole layout of `{ number, par, strokeIndex }`.

## How it works

- Course data comes from GHIN's course rating database, through the same `@spicygolf/ghin` client and server login as golfer search (see the `ghin-lookup` skill). No separate course API or key.
- `lib/ghin.ts`:
  - `searchCourses({ name, state })` calls `courses.search` (`crsCourseMethods.asmx/SearchCourses.json`). State is sent as `US-NC`. Inactive courses are dropped; at most 25 results.
  - `getCourseTees(courseId)` calls `courses.getDetails` (`GetCourseDetails.json`) and keeps only 18-hole tee sets with a `Total` rating. Per tee it returns rating, slope, par, yards and `holes` built from each hole's `Par` and `Allocation` (= stroke index). If any hole lacks either, `holes` is empty and the app treats the tee as having no layout.
  - Men's tees come first, then longest to shortest.
- Routes: `GET /api/courses/search?q=&state=` → `{ courses: [{ id, name, city, state }] }`; `GET /api/courses/<id>` → `{ course: { id, name, tees: [...] } }`. Errors use the same `{ error, code }` shape as the GHIN routes.
- In the setup wizard (`app/games/new/page.tsx`): search, tap a course to load its tees, then tap a tee to fill name, tee, rating, slope, par and the hole layout. Without GHIN, the user can type rating and slope and fill in the layout with `components/hole-layout-editor.tsx` (a Par row and a Hcp row for each nine). Saved courses keep the tee and layout in localStorage.
- Storage and scoring:
  - `POST /api/games` stores `teeName` and `courseHoles`. `normalizeCourseHoles` in `lib/handicap.ts` only accepts 18 holes, par 3–6, and stroke indexes that are exactly 1–18 with no repeats; anything else is stored as `null`.
  - The scores route looks up each hole's stroke index from the stored `courseHoles` on the server (`holeStrokeIndex`). Without a layout it falls back to `DEFAULT_STROKE_INDEXES` in `lib/handicap.ts`, which is generic and **will** misplace strokes at most courses.

## Check a course from the command line

From the repo root after `npm install`, with `GHIN_EMAIL`/`GHIN_PASSWORD` in the environment or `.env.local`:

```bash
node .claude/skills/course-lookup/scripts/course-lookup.mjs --name "Pine Needles" --state NC
node .claude/skills/course-lookup/scripts/course-lookup.mjs --course <CourseID>          # every tee, with Par/Hcp rows
node .claude/skills/course-lookup/scripts/course-lookup.mjs --course <CourseID> --raw    # full GHIN payload
```

The tee printout marks tees the app skips (not 18 holes, or no total rating) and tees with no per-hole layout. That's the quickest way to explain "my tee isn't listed" or "no hole layout".

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Search shows an error | GHIN login problem | See the `ghin-lookup` skill's troubleshooting table |
| No results | Name too specific, or wrong state | Search fewer words ("Pine Needles", not "Pine Needles Lodge & Golf Club"), or pick "All" for state |
| Tee missing | 9-hole tee, or GHIN has no total rating for it | Check with `--course <id>`; enter that tee by hand |
| "No hole layout yet" after picking a tee | GHIN has no `Allocation` for that tee (common outside the US) | Tap Add and type the Par and Hcp rows from the scorecard, then save the course |
| Strokes on odd holes in an old game | Game was created without a layout | Layout is fixed when the game is created. Start a new game (Play again) after adding the layout |
