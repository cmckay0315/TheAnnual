// Four-ball match play and the eight-team double-elimination bracket.
import assert from 'node:assert/strict'
import { courseHandicap, freezeMatchPlayers, matchState } from '../../lib/match-play'
import { SLOTS, champion, emptyMatch, losses, resolveBracket } from '../../lib/bracket'
import type { Match, Season, Team } from '../../lib/types'

const SI = [1, 10, 3, 12, 5, 14, 7, 16, 9, 2, 11, 4, 13, 6, 15, 8, 17, 18]
const PARS = [4, 4, 3, 5, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 4, 3, 5, 4]
const course = { name: 'Test CC', tee: 'Blue', rating: 71.5, slope: 125, par: 72, holes: PARS.map((p, i) => ({ number: i + 1, par: p, strokeIndex: SI[i] })) }

// WHS course handicap: 10.4 × 125/113 − 0.5 = 11.0 → 11
assert.equal(courseHandicap(10.4, course), 11)

const players = Array.from({ length: 16 }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}`, handicapIndex: i }))
const teams: Team[] = Array.from({ length: 8 }, (_, i) => ({ id: `t${i + 1}`, name: `T${i + 1}`, playerIds: [`p${2 * i + 1}`, `p${2 * i + 2}`], code: String(1000 + i), seed: i + 1 }))
const season: Season = { id: 'current', name: 'S', year: 2027, players, teams, allowance: 90 }

// Strokes off the low man at 90%: indexes 0,1,14,15 → course 0,1,15,16 → 90%: 0,1,14,14 → off the low man
const mp = freezeMatchPlayers([teams[0], teams[7]], players, course, 90)
assert.deepEqual(mp.map(p => p.courseHandicap), [0, 1, 15, 16])
assert.deepEqual(mp.map(p => p.strokes), [0, 1, 14, 14])

// Max index 10: the 14 and 15 play off 10 (course 11), but their real index is kept.
const capped = freezeMatchPlayers([teams[0], teams[7]], players, course, 100, [], 10)
assert.deepEqual(capped.map(p => p.courseHandicap), [0, 1, 11, 11])
assert.deepEqual(capped.map(p => p.handicapIndex), [0, 1, 14, 15])

// Team A wins the first 4 holes and halves the rest: 4 up with 3 left after 15 → "4 & 3".
function play(a: Team, b: Team, aWins: number, id = 'W1A'): Match {
  const m = emptyMatch(id, 'current')
  m.course = course
  m.players = freezeMatchPlayers([a, b], players, course, 90).map(p => ({ ...p, strokes: 0 })) // scratch for clarity
  m.teamIds = [a.id, b.id]
  for (const pid of [...a.playerIds, ...b.playerIds]) m.scores[pid] = PARS.map(p => p)
  for (let h = 0; h < aWins; h++) m.scores[a.playerIds[0]][h] = PARS[h] - 1
  return m
}
let st = matchState(play(teams[0], teams[7], 4), [teams[0], teams[7]])
assert.equal(st.result, '4 & 3'); assert.equal(st.winner, 0); assert.equal(st.decided, true)

// Not decided yet: only 10 holes in, 2 up.
const partial = play(teams[0], teams[7], 2)
for (const pid of Object.keys(partial.scores)) partial.scores[pid] = partial.scores[pid].map((g, i) => (i < 10 ? g : null))
st = matchState(partial, [teams[0], teams[7]])
assert.equal(st.result, '2 up thru 10'); assert.equal(st.decided, false)

// Best ball needs both partners in.
partial.scores.p2[0] = null
assert.equal(matchState(partial, [teams[0], teams[7]]).thru, 0)

// All square after 18 needs a playoff; the commissioner's pick decides it.
const sq = play(teams[0], teams[7], 0)
st = matchState(sq, [teams[0], teams[7]])
assert.equal(st.result, 'All square'); assert.equal(st.needsPlayoff, true); assert.equal(st.decided, false)
st = matchState(sq, [teams[0], teams[7]], 't8')
assert.equal(st.winner, 1); assert.equal(st.result, 'Won in playoff'); assert.equal(st.needsPlayoff, false)

// Whole bracket: the first team listed always wins, except where noted.
assert.equal(SLOTS.length, 15)
const results: Match[] = []
const run = (id: string, winFirst = true) => {
  const v = resolveBracket(season, results).find(x => x.slot.id === id)!
  assert.ok(v.teams[0] && v.teams[1], `${id} has both teams`)
  const [a, b] = winFirst ? [v.teams[0]!, v.teams[1]!] : [v.teams[1]!, v.teams[0]!]
  const m = play(a, b, 3, id)
  results.push(m)
  return resolveBracket(season, results).find(x => x.slot.id === id)!
}
// Opening day: 1v8, 4v5, 2v7, 3v6
let v = resolveBracket(season, results)
assert.deepEqual(v.slice(0, 4).map(x => x.teams.map(t => t!.seed)), [[1, 8], [4, 5], [2, 7], [3, 6]])
for (const id of ['W1A', 'W1B', 'W1C', 'W1D']) run(id)
v = resolveBracket(season, results)
assert.deepEqual(v.find(x => x.slot.id === 'W2A')!.teams.map(t => t!.seed), [1, 4])
assert.deepEqual(v.find(x => x.slot.id === 'L1A')!.teams.map(t => t!.seed), [8, 5])
for (const id of ['W2A', 'W2B', 'L1A', 'L1B']) run(id)
v = resolveBracket(season, results)
// L2A: winner L1A (8) vs loser W2B (3); L2B: winner L1B (7) vs loser W2A (4)
assert.deepEqual(v.find(x => x.slot.id === 'L2A')!.teams.map(t => t!.seed), [8, 3])
assert.deepEqual(v.find(x => x.slot.id === 'L2B')!.teams.map(t => t!.seed), [7, 4])
for (const id of ['L2A', 'L2B', 'W3', 'L3', 'L4']) run(id)
v = resolveBracket(season, results)
// W3: 1 beats 2; L3: 8 beats 7; L4: 8 vs 2 → 8 wins. Final: 1 vs 8.
assert.deepEqual(v.find(x => x.slot.id === 'F1')!.teams.map(t => t!.seed), [1, 8])
assert.equal(losses(v, 't5'), 2)
assert.equal(losses(v, 't8'), 1)
// Losers-bracket team wins the first final → deciding final is needed.
run('F1', false)
v = resolveBracket(season, results)
const f2 = v.find(x => x.slot.id === 'F2')!
assert.equal(f2.needed, true)
assert.deepEqual(f2.teams.map(t => t!.seed), [8, 1])
assert.equal(champion(v), null)
run('F2')
assert.equal(champion(resolveBracket(season, results))!.seed, 8)

// If the winners-bracket team wins the first final, it's over.
const r2 = results.filter(m => m.id !== 'F1' && m.id !== 'F2')
results.length = 0; results.push(...r2)
run('F1')
v = resolveBracket(season, results)
assert.equal(v.find(x => x.slot.id === 'F2')!.needed, false)
assert.equal(champion(v)!.seed, 1)

console.log('match + bracket ok')
