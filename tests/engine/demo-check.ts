// The demo season builds a sensible bracket: opening day decided, later matches under way.
import assert from 'node:assert/strict'
import { demoMatches, demoSeason } from '../../lib/demo'
import { resolveBracket } from '../../lib/bracket'

const season = demoSeason()
assert.equal(season.teams.length, 8)
assert.equal(new Set(season.teams.map(t => t.code)).size, 8)
const matches = demoMatches(season)
const views = resolveBracket(season, matches)
for (const id of ['W1A', 'W1B', 'W1C', 'W1D']) {
  const v = views.find(x => x.slot.id === id)!
  // Played out (a tie after 18 is possible but shows as needing a playoff).
  assert.ok(v.state!.decided || v.state!.needsPlayoff, `${id} finished`)
}
const w2a = views.find(x => x.slot.id === 'W2A')!
assert.ok(!w2a.teams.includes(null) || w2a.state === null)
// Every gross score is golf: at least 2.
for (const m of matches) for (const row of Object.values(m.scores)) for (const g of row) assert.ok(g == null || g >= 2)
console.log('demo ok', views.slice(0, 6).map(v => `${v.slot.id} ${v.state?.result}`).join(' | '))
