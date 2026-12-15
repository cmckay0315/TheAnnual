import { strokesOnHole } from '@/lib/handicap'
import type { EventPlayer, EventTeam, GolfEvent, Season } from '@/lib/types'

// World Handicap System course handicap: index × slope / 113 + (course rating − par), rounded.
export function courseHandicap(index: number | null, slope: number, rating: number, par: number): number {
  if (index == null || !Number.isFinite(index)) return 0
  return Math.round((index * slope) / 113 + (rating - par))
}

export function playingHandicap(courseHcp: number, allowance: number): number {
  return Math.round((courseHcp * allowance) / 100)
}

// Freezes each player's handicap for the event from the event's tee. The index comes from
// `keep` (the index already frozen on the event) when given, otherwise from the season roster.
export function freezeHandicaps(event: Pick<GolfEvent, 'course' | 'allowance' | 'teams'>, season: Season, keep: EventPlayer[] = []): EventPlayer[] {
  const ids = event.teams.flatMap(t => t.playerIds)
  return ids.flatMap(id => {
    const p = season.players.find(x => x.id === id)
    if (!p) return []
    const old = keep.find(k => k.playerId === id)
    const index = old ? old.handicapIndex : p.handicapIndex
    const c = event.course
    const ch = c ? courseHandicap(index, c.slope, c.rating, c.par) : 0
    return [{ playerId: p.id, name: p.name, handicapIndex: index, courseHandicap: ch, playingHandicap: playingHandicap(ch, event.allowance) }]
  })
}

export function netFor(event: GolfEvent, playerId: string, hole: number): number | null {
  const gross = event.scores[playerId]?.[hole - 1]
  if (gross == null) return null
  const ep = event.players.find(p => p.playerId === playerId)
  const si = event.course?.holes[hole - 1]?.strokeIndex ?? hole
  return gross - strokesOnHole(ep?.playingHandicap ?? 0, si)
}

export function strokesFor(event: GolfEvent, playerId: string, hole: number): number {
  const ep = event.players.find(p => p.playerId === playerId)
  const si = event.course?.holes[hole - 1]?.strokeIndex ?? hole
  return strokesOnHole(ep?.playingHandicap ?? 0, si)
}

// The team's score on a hole: the sum of its best N net balls. Null until N players have a score
// (a team with fewer players than N counts everyone it has).
export function teamHole(event: GolfEvent, team: EventTeam, hole: number): number | null {
  const need = Math.min(event.bestBalls, team.playerIds.length)
  const nets = team.playerIds.map(id => netFor(event, id, hole)).filter((n): n is number => n != null).sort((a, b) => a - b)
  if (need === 0 || nets.length < need) return null
  return nets.slice(0, need).reduce((a, b) => a + b, 0)
}

export interface TeamLine {
  team: EventTeam
  holes: (number | null)[]
  thru: number
  total: number
  toPar: number
  position: number
  tied: boolean
}

export function holePar(event: GolfEvent, hole: number): number {
  return event.course?.holes[hole - 1]?.par ?? 4
}

// Ranked by net score to par over the holes played. Teams that haven't started go last.
export function leaderboard(event: GolfEvent): TeamLine[] {
  const lines = event.teams.map(team => {
    const holes = Array.from({ length: 18 }, (_, i) => teamHole(event, team, i + 1))
    let total = 0, par = 0, thru = 0
    holes.forEach((s, i) => {
      if (s == null) return
      thru++
      total += s
      par += holePar(event, i + 1) * Math.min(event.bestBalls, team.playerIds.length)
    })
    return { team, holes, thru, total, toPar: total - par, position: 0, tied: false }
  })
  lines.sort((a, b) => (a.thru === 0 ? 1 : 0) - (b.thru === 0 ? 1 : 0) || a.toPar - b.toPar || b.thru - a.thru)
  lines.forEach((l, i) => {
    const prev = lines[i - 1]
    l.position = prev && prev.thru > 0 && l.thru > 0 && prev.toPar === l.toPar ? prev.position : i + 1
  })
  for (const l of lines) l.tied = l.thru > 0 && lines.filter(o => o.thru > 0 && o.position === l.position).length > 1
  return lines
}

// Points for each team: tied teams share the points of the places they cover, rounded to 0.1.
export function eventPoints(event: GolfEvent, table: number[]): Map<string, number> {
  const out = new Map<string, number>()
  const lines = leaderboard(event).filter(l => l.thru > 0)
  for (const l of lines) {
    const tiedCount = lines.filter(o => o.position === l.position).length
    let sum = 0
    for (let k = 0; k < tiedCount; k++) sum += table[l.position - 1 + k] ?? 0
    out.set(l.team.id, Math.round((sum / tiedCount) * 10) / 10)
  }
  return out
}

export interface StandingLine {
  playerId: string
  name: string
  points: number
  counted: number
  played: number
  wins: number
  results: { eventId: string; points: number; position: number; counted: boolean }[]
  position: number
}

// Season standings from final events. Every player on a team gets the team's points.
export function seasonStandings(season: Season, events: GolfEvent[]): StandingLine[] {
  const finals = events.filter(e => e.status === 'final').sort((a, b) => a.date.localeCompare(b.date))
  const lines: StandingLine[] = season.players.map(p => ({ playerId: p.id, name: p.name, points: 0, counted: 0, played: 0, wins: 0, results: [], position: 0 }))
  for (const ev of finals) {
    const pts = eventPoints(ev, season.pointsTable)
    const board = leaderboard(ev)
    for (const l of board) {
      if (l.thru === 0) continue
      for (const pid of l.team.playerIds) {
        const line = lines.find(x => x.playerId === pid)
        if (!line) continue
        line.played++
        if (l.position === 1) line.wins++
        line.results.push({ eventId: ev.id, points: pts.get(l.team.id) ?? 0, position: l.position, counted: true })
      }
    }
  }
  for (const line of lines) {
    if (season.bestOf && line.results.length > season.bestOf) {
      const keep = [...line.results].sort((a, b) => b.points - a.points).slice(0, season.bestOf)
      for (const r of line.results) r.counted = keep.includes(r)
    }
    const counted = line.results.filter(r => r.counted)
    line.counted = counted.length
    line.points = Math.round(counted.reduce((a, r) => a + r.points, 0) * 10) / 10
  }
  lines.sort((a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name))
  lines.forEach((l, i) => { l.position = i > 0 && lines[i - 1].points === l.points && lines[i - 1].wins === l.wins ? lines[i - 1].position : i + 1 })
  return lines
}

export function formatToPar(n: number): string {
  return n === 0 ? 'E' : n > 0 ? `+${n}` : String(n)
}

export const DEFAULT_POINTS = [100, 80, 65, 55, 45, 40, 35, 30, 25, 20, 15, 10]
