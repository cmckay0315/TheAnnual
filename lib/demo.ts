import { emptyMatch, resolveBracket } from '@/lib/bracket'
import { freezeMatchPlayers } from '@/lib/match-play'
import type { EventCourse, Match, Season } from '@/lib/types'

// A made-up season to click around in: 16 players, 8 teams, opening day played at The Plantation,
// one winners semifinal and one losers match under way.
const NAMES = ['Mike Ross', 'Dan Kline', 'Tom Hale', 'Jay Park', 'Rob Vance', 'Ken Ortiz', 'Pete Lang', 'Matt Burke',
  'Steve Cole', 'Nick Shaw', 'Greg Moss', 'Ben Tate', 'Will Dunn', 'Sam Reyes', 'Joe Pratt', 'Luke Hart']
const INDEX = [3.1, 14.2, 7.8, 11.5, 1.9, 18.4, 9.3, 12.7, 5.6, 16.1, 8.2, 13.9, 4.4, 20.3, 10.8, 6.7]
const TEAM_NAMES = ['Fore Play', 'Grip It & Sip It', 'The Shankees', 'Bogey Men', 'Sand Bandits', 'Mulligan Stew', 'Par Tee Animals', 'Hole Patrol']

export const DEMO_COURSE: EventCourse = {
  name: 'The Plantation', tee: 'Blue', rating: 71.9, slope: 131, par: 72,
  holes: [4, 5, 3, 4, 4, 3, 4, 5, 4, 4, 4, 3, 5, 4, 4, 3, 5, 4].map((par, i) => ({ number: i + 1, par, strokeIndex: [7, 3, 15, 1, 11, 17, 9, 5, 13, 8, 2, 16, 6, 12, 4, 18, 10, 14][i] })),
}

// Repeatable "random" so the demo looks the same every time.
function rng(seed: number) {
  return () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
}

export function demoSeason(): Season {
  const players = NAMES.map((name, i) => ({ id: `d${i + 1}`, name, ghinNumber: null, handicapIndex: INDEX[i] }))
  const teams = TEAM_NAMES.map((name, i) => ({ id: `dt${i + 1}`, name, playerIds: [players[2 * i].id, players[2 * i + 1].id], code: String(1001 + i * 1111).slice(0, 4), seed: i + 1 }))
  return { id: 'current', name: 'The Annual 2027 (demo)', year: 2027, players, teams, allowance: 80 }
}

const PLAN: { id: string; date: string; venue: string; holes: number }[] = [
  { id: 'W1A', date: '2027-01-16', venue: 'The Plantation, Indio', holes: 18 },
  { id: 'W1B', date: '2027-01-16', venue: 'The Plantation, Indio', holes: 18 },
  { id: 'W1C', date: '2027-01-16', venue: 'The Plantation, Indio', holes: 18 },
  { id: 'W1D', date: '2027-01-16', venue: 'The Plantation, Indio', holes: 18 },
  { id: 'W2A', date: '2027-03-06', venue: 'PGA West, La Quinta', holes: 11 },
  { id: 'L1A', date: '2027-03-13', venue: 'Indian Wells Golf Resort', holes: 6 },
]

// Plays the planned matches in bracket order, so later ones get the right teams.
export function demoMatches(season: Season, course: EventCourse = DEMO_COURSE): Match[] {
  const out: Match[] = []
  const rand = rng(7)
  for (const plan of PLAN) {
    const view = resolveBracket(season, out).find(v => v.slot.id === plan.id)!
    const teams = [view.teams[0]!, view.teams[1]!]
    const m = emptyMatch(plan.id, season.id)
    m.date = plan.date
    m.venue = plan.venue
    m.course = course
    m.teamIds = teams.map(t => t.id)
    m.players = freezeMatchPlayers(teams, season.players, course, season.allowance)
    for (const pid of teams.flatMap(t => t.playerIds)) {
      const idx = season.players.find(p => p.id === pid)!.handicapIndex ?? 10
      m.scores[pid] = course.holes.map((h, i) => {
        if (i >= plan.holes) return null
        // Roughly the player's handicap over par across 18, with the odd birdie and blow-up.
        const r = rand()
        const over = r < 0.08 ? -1 : r < 0.08 + idx / 36 ? 1 : r > 0.95 ? 2 : r < 0.1 + idx / 20 ? 1 : 0
        return Math.max(2, h.par + over + (idx > 15 && rand() < 0.2 ? 1 : 0))
      })
    }
    out.push(m)
    // A tie after 18 goes to a playoff: the demo has the first team win it.
    const after = resolveBracket(season, out).find(v => v.slot.id === plan.id)!
    if (after.state?.needsPlayoff) m.winnerOverride = teams[0].id
  }
  return out
}
