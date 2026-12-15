'use client'

import { bestBall, holePar, matchState, strokesFor } from '@/lib/match-play'
import { teamLabel } from '@/lib/bracket'
import { ScoreMark, StrokeDots } from '@/components/score-mark'
import { cn } from '@/lib/utils'
import type { Match, Season, Team } from '@/lib/types'

const COLORS = ['text-[#2563eb]', 'text-[#ea580c]']
const BG = ['bg-[#2563eb]/10', 'bg-[#ea580c]/10']

// The match card: front and back nine with all four players, each team's best ball and the match
// status after every hole. The ball that counts for each team is shaded.
export function MatchCard({ match, teams, season, onHole }: { match: Match; teams: [Team, Team]; season: Season; onHole?: (hole: number) => void }) {
  const st = matchState(match, teams)
  return (
    <div className="space-y-3">
      {[0, 9].map(start => <Nine key={start} start={start} match={match} teams={teams} season={season} st={st} onHole={onHole} />)}
    </div>
  )
}

function Nine({ start, match, teams, season, st, onHole }: { start: number; match: Match; teams: [Team, Team]; season: Season; st: ReturnType<typeof matchState>; onHole?: (hole: number) => void }) {
  const holes = Array.from({ length: 9 }, (_, i) => start + i + 1)
  // Running match status after each hole.
  const running: string[] = []
  let lead = 0
  st.holes.forEach((h, i) => {
    if (h === 0) lead++
    else if (h === 1) lead--
    running[i] = h == null ? '' : lead === 0 ? 'AS' : `${Math.abs(lead)}${lead > 0 ? '▲' : '▼'}`
  })
  const name = (id: string) => season.players.find(p => p.id === id)?.name.split(' ')[0] ?? '—'
  return (
    <div className="overflow-x-auto no-scrollbar rounded-2xl border bg-card">
      <table className="w-full border-collapse text-[13px] tabular">
        <thead>
          <tr className="bg-primary text-primary-foreground">
            <th className="sticky left-0 z-10 bg-primary px-2 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wider">{start === 0 ? 'Out' : 'In'}</th>
            {holes.map(h => <th key={h} className="px-0.5 py-1.5 font-semibold">{onHole ? <button onClick={() => onHole(h)} className="w-full" aria-label={`Score hole ${h}`}>{h}</button> : h}</th>)}
          </tr>
          <tr className="border-b text-[11px] text-muted-foreground">
            <td className="sticky left-0 z-10 bg-card px-2 py-1">Par</td>
            {holes.map(h => <td key={h} className="text-center">{holePar(match, h)}</td>)}
          </tr>
        </thead>
        <tbody>
          {teams.map((team, ti) => (
            <TeamRows key={team.id} ti={ti} team={team} holes={holes} match={match} name={name} label={teamLabel(team, season)} onHole={onHole} />
          ))}
          <tr className="bg-secondary/60 font-semibold">
            <td className="sticky left-0 z-10 whitespace-nowrap bg-secondary px-2 py-1.5 text-[12px]">Match</td>
            {holes.map(h => {
              const r = running[h - 1]
              return <td key={h} className={cn('text-center text-[12px]', r.endsWith('▲') ? COLORS[0] : r.endsWith('▼') ? COLORS[1] : '')}>{r.replace(/[▲▼]/, '')}</td>
            })}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function TeamRows({ ti, team, holes, match, name, label, onHole }: { ti: number; team: Team; holes: number[]; match: Match; name: (id: string) => string; label: string; onHole?: (h: number) => void }) {
  return (
    <>
      {team.playerIds.map(pid => (
        <tr key={pid} className="border-b">
          <td className={cn('sticky left-0 z-10 max-w-[84px] truncate bg-card pl-2 pr-1 font-medium', COLORS[ti])}>
            {name(pid)}<span className="ml-1 text-[11px] text-muted-foreground">{match.players.find(p => p.playerId === pid)?.strokes ?? ''}</span>
          </td>
          {holes.map(h => {
            const g = match.scores[pid]?.[h - 1] ?? null
            const best = bestBall(match, team, h)
            const counts = g != null && best != null && g - strokesFor(match, pid, h) === best
            return (
              <td key={h} className="relative h-9 min-w-[28px] text-center" onClick={onHole ? () => onHole(h) : undefined}>
                <div className={cn('mx-auto grid h-8 w-7 place-items-center rounded-md', counts && BG[ti])}>
                  {g != null ? <ScoreMark gross={g} par={holePar(match, h)} /> : <span className="text-muted-foreground/40">·</span>}
                </div>
                <StrokeDots n={strokesFor(match, pid, h)} />
              </td>
            )
          })}
        </tr>
      ))}
      <tr className="border-b bg-background/40" aria-label={`${label} best ball`}>
        <td className={cn('sticky left-0 z-10 whitespace-nowrap bg-card px-2 py-1 text-[11px] font-semibold uppercase tracking-wider', COLORS[ti])}>Best</td>
        {holes.map(h => <td key={h} className={cn('text-center font-semibold', COLORS[ti])}>{bestBall(match, team, h) ?? ''}</td>)}
      </tr>
    </>
  )
}
