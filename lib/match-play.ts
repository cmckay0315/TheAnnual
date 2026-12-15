import { strokesOnHole } from '@/lib/handicap'
import type { EventCourse, Match, MatchPlayer, Player, Team } from '@/lib/types'

// World Handicap System course handicap: index × slope / 113 + (course rating − par), rounded.
export function courseHandicap(index: number | null, course: EventCourse | null): number {
  if (index == null || !Number.isFinite(index) || !course) return 0
  return Math.round((index * course.slope) / 113 + (course.rating - course.par)) || 0 // no −0
}

// Four-ball match play: each course handicap × allowance (rounded), then everyone plays off the
// low man of the four.
export function freezeMatchPlayers(teams: Team[], roster: Player[], course: EventCourse | null, allowance: number, keep: MatchPlayer[] = [], maxIndex: number | null = null): MatchPlayer[] {
  const rows = teams.flatMap(t => t.playerIds).flatMap(id => {
    const p = roster.find(x => x.id === id)
    if (!p) return []
    const old = keep.find(k => k.playerId === id)
    const index = old ? old.handicapIndex : p.handicapIndex
    // The season's max index caps what a player plays off; the real index is kept for display.
    const ch = courseHandicap(index != null && maxIndex != null ? Math.min(index, maxIndex) : index, course)
    return [{ playerId: id, name: p.name, handicapIndex: index, courseHandicap: ch, allowed: Math.round((ch * allowance) / 100) }]
  })
  const low = rows.length ? Math.min(...rows.map(r => r.allowed)) : 0
  return rows.map(({ allowed, ...r }) => ({ ...r, strokes: allowed - low }))
}

export function holePar(m: Pick<Match, 'course'>, hole: number): number {
  return m.course?.holes[hole - 1]?.par ?? 4
}
export function holeSI(m: Pick<Match, 'course'>, hole: number): number {
  return m.course?.holes[hole - 1]?.strokeIndex ?? hole
}

export function strokesFor(m: Match, playerId: string, hole: number): number {
  return strokesOnHole(m.players.find(p => p.playerId === playerId)?.strokes ?? 0, holeSI(m, hole))
}

export function netFor(m: Match, playerId: string, hole: number): number | null {
  const g = m.scores[playerId]?.[hole - 1]
  return g == null ? null : g - strokesFor(m, playerId, hole)
}

// A team's best net ball on a hole; null until both partners have a score (a one-man team counts its one).
export function bestBall(m: Match, team: Team, hole: number): number | null {
  const nets = team.playerIds.map(id => netFor(m, id, hole))
  if (nets.some(n => n == null) || !nets.length) return null
  return Math.min(...(nets as number[]))
}

export interface MatchState {
  holes: (0 | 1 | 'halved' | null)[] // who won each hole (index into teams)
  thru: number
  lead: number // positive: teams[0] up
  decided: boolean
  winner: 0 | 1 | null
  result: string // "3 & 2", "1 up", "2 up thru 12", "All square", ""
  needsPlayoff: boolean
}

// Holes are counted in order: the match state is "thru" the last hole in an unbroken run from 1.
export function matchState(m: Match, teams: [Team, Team], override: string | null = m.winnerOverride): MatchState {
  const holes = Array.from({ length: 18 }, (_, i) => {
    const a = bestBall(m, teams[0], i + 1), b = bestBall(m, teams[1], i + 1)
    if (a == null || b == null) return null
    return a < b ? 0 : b < a ? 1 : 'halved'
  }) as MatchState['holes']
  let lead = 0, thru = 0, decidedAt = 0
  for (let i = 0; i < 18; i++) {
    const h = holes[i]
    if (h == null) break
    thru = i + 1
    if (h === 0) lead++
    else if (h === 1) lead--
    if (!decidedAt && Math.abs(lead) > 18 - thru) decidedAt = thru
  }
  const up = Math.abs(lead)
  let winner: 0 | 1 | null = null
  let result = ''
  let decided = false
  if (decidedAt) {
    // Use the lead at the moment it was decided (later holes may have been entered anyway).
    let l = 0
    for (let i = 0; i < decidedAt; i++) l += holes[i] === 0 ? 1 : holes[i] === 1 ? -1 : 0
    winner = l > 0 ? 0 : 1
    decided = true
    const left = 18 - decidedAt
    result = left ? `${Math.abs(l)} & ${left}` : `${Math.abs(l)} up`
  } else if (thru > 0) {
    result = thru === 18 ? 'All square' : lead === 0 ? `All square thru ${thru}` : `${up} up thru ${thru}`
  }
  const needsPlayoff = thru === 18 && lead === 0
  const oi = override ? teams.findIndex(t => t.id === override) : -1
  if (oi === 0 || oi === 1) {
    winner = oi
    decided = true
    if (!result || needsPlayoff) result = needsPlayoff ? 'Won in playoff' : 'Won'
  }
  return { holes, thru, lead, decided, winner, result, needsPlayoff: needsPlayoff && !decided }
}
