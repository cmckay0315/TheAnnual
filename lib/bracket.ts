import { matchState, type MatchState } from '@/lib/match-play'
import type { Match, Season, Team } from '@/lib/types'

// Eight-team double elimination: 14 matches, plus a deciding final if the losers-bracket team wins
// the first final. A source is a seed, or the winner / loser of an earlier slot.
type Src = { seed: number } | { winner: string } | { loser: string }
export interface Slot { id: string; round: string; side: 'winners' | 'losers' | 'final'; label: string; a: Src; b: Src }

export const SLOTS: Slot[] = [
  { id: 'W1A', side: 'winners', round: 'Opening day', label: 'Match 1', a: { seed: 1 }, b: { seed: 8 } },
  { id: 'W1B', side: 'winners', round: 'Opening day', label: 'Match 2', a: { seed: 4 }, b: { seed: 5 } },
  { id: 'W1C', side: 'winners', round: 'Opening day', label: 'Match 3', a: { seed: 2 }, b: { seed: 7 } },
  { id: 'W1D', side: 'winners', round: 'Opening day', label: 'Match 4', a: { seed: 3 }, b: { seed: 6 } },
  { id: 'W2A', side: 'winners', round: 'Winners semifinals', label: 'Match 5', a: { winner: 'W1A' }, b: { winner: 'W1B' } },
  { id: 'W2B', side: 'winners', round: 'Winners semifinals', label: 'Match 6', a: { winner: 'W1C' }, b: { winner: 'W1D' } },
  { id: 'L1A', side: 'losers', round: 'Losers round 1', label: 'Match 7', a: { loser: 'W1A' }, b: { loser: 'W1B' } },
  { id: 'L1B', side: 'losers', round: 'Losers round 1', label: 'Match 8', a: { loser: 'W1C' }, b: { loser: 'W1D' } },
  // Crossed so a team doesn't meet the side that just beat it.
  { id: 'L2A', side: 'losers', round: 'Losers round 2', label: 'Match 9', a: { winner: 'L1A' }, b: { loser: 'W2B' } },
  { id: 'L2B', side: 'losers', round: 'Losers round 2', label: 'Match 10', a: { winner: 'L1B' }, b: { loser: 'W2A' } },
  { id: 'W3', side: 'winners', round: 'Winners final', label: 'Match 11', a: { winner: 'W2A' }, b: { winner: 'W2B' } },
  { id: 'L3', side: 'losers', round: 'Losers semifinal', label: 'Match 12', a: { winner: 'L2A' }, b: { winner: 'L2B' } },
  { id: 'L4', side: 'losers', round: 'Losers final', label: 'Match 13', a: { winner: 'L3' }, b: { loser: 'W3' } },
  { id: 'F1', side: 'final', round: 'The Final', label: 'Match 14', a: { winner: 'W3' }, b: { winner: 'L4' } },
  { id: 'F2', side: 'final', round: 'Deciding final', label: 'Match 15', a: { winner: 'F1' }, b: { loser: 'F1' } },
]

// Where each match is played unless the commissioner changes it.
export const DEFAULT_VENUE: Record<string, string> = {
  W1A: 'The Plantation, Indio', W1B: 'The Plantation, Indio', W1C: 'The Plantation, Indio', W1D: 'The Plantation, Indio',
  F1: 'Pine Valley, NJ', F2: 'Pine Valley, NJ',
}

export interface SlotView {
  slot: Slot
  match: Match
  teams: [Team | null, Team | null]
  state: MatchState | null
  winner: Team | null
  loser: Team | null
  // The deciding final only happens if the losers-bracket team wins the first final.
  needed: boolean
}

export function emptyMatch(id: string, seasonId: string): Match {
  return { id, seasonId, date: null, venue: DEFAULT_VENUE[id] ?? '', course: null, players: [], teamIds: [], scores: {}, winnerOverride: null }
}

export function resolveBracket(season: Season, matches: Match[]): SlotView[] {
  const out = new Map<string, SlotView>()
  const pick = (s: Src): Team | null => {
    if ('seed' in s) return season.teams.find(t => t.seed === s.seed) ?? null
    const v = out.get('winner' in s ? s.winner : s.loser)
    return v ? ('winner' in s ? v.winner : v.loser) : null
  }
  for (const slot of SLOTS) {
    const match = matches.find(m => m.id === slot.id) ?? emptyMatch(slot.id, season.id)
    const teams: [Team | null, Team | null] = [pick(slot.a), pick(slot.b)]
    let needed = true
    if (slot.id === 'F2') {
      const f1 = out.get('F1')!
      // F1's second team came from the losers bracket.
      needed = !f1.winner || f1.winner.id === f1.teams[1]?.id
    }
    const state = teams[0] && teams[1] ? matchState(match, teams as [Team, Team]) : null
    const winner = state?.decided && state.winner != null ? teams[state.winner] : null
    const loser = state?.decided && state.winner != null ? teams[1 - state.winner] : null
    out.set(slot.id, { slot, match, teams, state, winner, loser, needed })
  }
  return Array.from(out.values())
}

export function champion(views: SlotView[]): Team | null {
  const f1 = views.find(v => v.slot.id === 'F1')!
  const f2 = views.find(v => v.slot.id === 'F2')!
  if (f1.winner && f1.winner.id === f1.teams[0]?.id) return f1.winner
  return f2.winner
}

// Teams still alive: fewer than two losses.
export function losses(views: SlotView[], teamId: string): number {
  return views.filter(v => v.loser?.id === teamId).length
}

export function teamLabel(t: Team | null, season: Season): string {
  if (!t) return 'TBD'
  // No team names: always the two last names.
  return t.playerIds.map(id => season.players.find(p => p.id === id)?.name.split(' ').slice(-1)[0]).join(' / ')
}

// What a not-yet-known team slot says: "Winner M5", "Loser M11", or the seed.
export function sourceLabel(slot: Slot, side: 0 | 1): string {
  const src = side === 0 ? slot.a : slot.b
  if ('seed' in src) return `Seed ${src.seed}`
  const id = 'winner' in src ? src.winner : src.loser
  const n = SLOTS.find(x => x.id === id)?.label.replace('Match ', 'M') ?? id
  return `${'winner' in src ? 'Winner' : 'Loser'} ${n}`
}
