// Team best ball: hole scores, leaderboard ties, points split and season standings.
import assert from 'node:assert/strict'
import { courseHandicap, eventPoints, freezeHandicaps, leaderboard, playingHandicap, seasonStandings, teamHole } from '../../lib/best-ball'
import type { GolfEvent, Season } from '../../lib/types'

const SI = [1, 10, 3, 12, 5, 14, 7, 16, 9, 2, 11, 4, 13, 6, 15, 8, 17, 18]
const PARS = [4, 4, 3, 5, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 4, 3, 5, 4] // par 72
const course = { name: 'Test CC', tee: 'Blue', rating: 71.5, slope: 125, par: 72, holes: PARS.map((p, i) => ({ number: i + 1, par: p, strokeIndex: SI[i] })) }

// WHS: 10.4 × 125/113 + (71.5 − 72) = 11.50 − 0.5 = 11.0 → 11
assert.equal(courseHandicap(10.4, 125, 71.5, 72), 11)
assert.equal(courseHandicap(null, 125, 71.5, 72), 0)
assert.equal(playingHandicap(11, 85), 9) // 9.35 → 9
assert.equal(playingHandicap(18, 85), 15) // 15.3 → 15

const season: Season = {
  id: 'current', name: 'T', year: 2026, pointsTable: [100, 80, 65, 55], bestOf: null,
  players: [
    { id: 'a', name: 'Al A', handicapIndex: 0 }, { id: 'b', name: 'Bo B', handicapIndex: 18.2 },
    { id: 'c', name: 'Cy C', handicapIndex: 5 }, { id: 'd', name: 'Di D', handicapIndex: 10 },
    { id: 'e', name: 'Ed E', handicapIndex: 2 }, { id: 'f', name: 'Fi F', handicapIndex: 2 },
  ],
}
const teams = [
  { id: 't1', name: 'One', playerIds: ['a', 'b'], code: '1111' },
  { id: 't2', name: 'Two', playerIds: ['c', 'd'], code: '2222' },
  { id: 't3', name: 'Three', playerIds: ['e', 'f'], code: '3333' },
]
const base = { course, allowance: 100, teams }
const players = freezeHandicaps(base, season)
// b: 18.2 × 125/113 − 0.5 = 19.63 → 20 strokes; plays 20 at 100%
assert.equal(players.find(p => p.playerId === 'b')!.playingHandicap, 20)

const blank = () => Object.fromEntries(season.players.map(p => [p.id, Array(18).fill(null) as (number | null)[]]))
const ev = (scores: GolfEvent['scores'], over: Partial<GolfEvent> = {}): GolfEvent => ({
  id: 'e1', seasonId: 'current', name: 'E1', date: '2026-05-01', course, allowance: 100, bestBalls: 1,
  players, teams, scores, status: 'live', ...over,
})

// Hole 1 (par 4, SI 1): a makes 4 (no stroke) → net 4; b makes 5 with 2 strokes (20 ≥ 19) → net 3.
const s = blank()
s.a[0] = 4; s.b[0] = 5
let e = ev(s)
assert.equal(teamHole(e, teams[0], 1), 3)
// Team Two has only one score in: best 1 counts it.
s.c[0] = 4
e = ev(s)
// c: 5 × 125/113 − 0.5 = 5.03 → 5 strokes, SI 1 gets one: net 3
assert.equal(teamHole(e, teams[1], 1), 3)
// Best 2 needs two scores.
assert.equal(teamHole(ev(s, { bestBalls: 2 }), teams[1], 1), null)
assert.equal(teamHole(ev(s, { bestBalls: 2 }), teams[0], 1), 7)

// Leaderboard: One −1 thru 1, Two −1 thru 1 (tied), Three not started → last.
let board = leaderboard(e)
assert.deepEqual(board.map(l => [l.team.id, l.position, l.toPar, l.tied]), [['t1', 1, -1, true], ['t2', 1, -1, true], ['t3', 3, 0, false]])

// Points: tied for 1st split 100 + 80 → 90 each; Three hasn't played → none.
const pts = eventPoints(e, season.pointsTable)
assert.equal(pts.get('t1'), 90)
assert.equal(pts.get('t2'), 90)
assert.equal(pts.has('t3'), false)

// A full round where Three wins outright, Two second, One third.
const full = blank()
for (let h = 0; h < 18; h++) {
  full.a[h] = PARS[h] + 1; full.b[h] = PARS[h] + 2 // b nets about par+1 on most
  full.c[h] = PARS[h]; full.d[h] = PARS[h] + 1
  full.e[h] = PARS[h] - (h < 6 ? 1 : 0); full.f[h] = PARS[h] // e birdies 1–6: Three −8, Two −5, One well over
}
const e2 = ev(full, { id: 'e2', status: 'final' })
board = leaderboard(e2)
assert.deepEqual(board.map(l => l.team.id), ['t3', 't2', 't1'])
assert.equal(board[0].thru, 18)

// Season: only final events count; every teammate gets the team's points.
const st = seasonStandings(season, [e /* live, ignored */, e2])
const byId = Object.fromEntries(st.map(x => [x.playerId, x]))
assert.equal(byId.e.points, 100); assert.equal(byId.f.points, 100); assert.equal(byId.e.wins, 1)
assert.equal(byId.c.points, 80); assert.equal(byId.a.points, 65)
assert.equal(st[0].position, 1); assert.equal(st[1].position, 1) // e and f tie
assert.equal(byId.a.played, 1)

// Best-of: with bestOf 1 only the better of two results counts.
const e3 = ev(full, { id: 'e3', date: '2026-06-01', status: 'final', teams: [{ ...teams[0], playerIds: ['e', 'a'] }, { ...teams[1] }, { ...teams[2], playerIds: ['f', 'b'] }] })
const st2 = seasonStandings({ ...season, bestOf: 1 }, [e2, e3])
const eLine = st2.find(x => x.playerId === 'e')!
assert.equal(eLine.played, 2)
assert.equal(eLine.counted, 1)
assert.equal(eLine.points, 100)

console.log('best-ball ok')
