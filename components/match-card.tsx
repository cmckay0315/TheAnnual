'use client'

import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { bestBall, holePar, matchState, strokesFor } from '@/lib/match-play'
import { teamLabel } from '@/lib/bracket'
import { ScoreMark, StrokeDots } from '@/components/score-mark'
import { cn } from '@/lib/utils'
import type { Match, Season, Team } from '@/lib/types'

const COLORS = ['text-[#2563eb]', 'text-[#ea580c]']
const BG = ['bg-[#2563eb]/10', 'bg-[#ea580c]/10']

// The match card, as The Wager does it: the nine being played in full, with all four players, each
// team's best ball and the match status after every hole. The other nine folds to one line (tap to
// open); on the back nine the back sits on top. Opening the other nine sticks until play moves on.
export function MatchCard({ match, teams, season, onHole }: { match: Match; teams: [Team, Team]; season: Season; onHole?: (hole: number) => void }) {
  const st = matchState(match, teams)
  const onBack = Object.values(match.scores).some(row => row.slice(9).some(g => g != null))
  const phase = onBack ? 9 : 0
  const key = `annual-nines-${match.id}`
  const [open, setOpen] = useState(false)
  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem(key) ?? 'null'); setOpen(!!saved && saved.phase === phase && saved.open === true) } catch { setOpen(false) }
  }, [key, phase])
  const toggle = (next: boolean) => { setOpen(next); try { localStorage.setItem(key, JSON.stringify({ phase, open: next })) } catch {} }
  const nine = (start: number) => <Nine key={start} start={start} match={match} teams={teams} season={season} st={st} onHole={onHole} legend={start === phase} />
  const other = phase === 0 ? 9 : 0
  const label = other === 0 ? 'Front 9' : 'Back 9'
  return (
    <div className="space-y-3">
      {nine(phase)}
      {open ? (
        <div className="space-y-1.5">
          <button onClick={() => toggle(false)} aria-expanded="true" className="flex w-full items-center justify-between px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {label}<span className="flex items-center gap-1 normal-case tracking-normal">Hide <ChevronDown className="h-4 w-4 rotate-180" /></span>
          </button>
          {nine(other)}
        </div>
      ) : (
        <Folded start={other} label={label} match={match} teams={teams} season={season} st={st} onOpen={() => toggle(true)} />
      )}
      <PlayerStats match={match} teams={teams} season={season} st={st} />
    </div>
  )
}

// Each player's round so far: gross (to par), net, birdies, pars, and holes won (their net ball
// counted and the team won the hole). Same table as The Wager's.
function PlayerStats({ match, teams, season, st }: { match: Match; teams: [Team, Team]; season: Season; st: ReturnType<typeof matchState> }) {
  const name = (id: string) => season.players.find(p => p.id === id)?.name.split(' ').slice(-1)[0] ?? '—'
  const fmt = (n: number) => (n === 0 ? 'E' : n > 0 ? `+${n}` : String(n))
  return (
    <div aria-label="Player stats" className="rounded-2xl border bg-card px-3 py-2.5">
      <table className="tabular w-full text-[13px]">
        <thead>
          <tr className="text-[11px] text-muted-foreground">
            <th className="w-[30%] pb-1 text-left font-medium" />
            <th className="pb-1 font-medium">Gross</th>
            <th className="pb-1 font-medium">Net</th>
            <th className="pb-1 font-medium">Birdies</th>
            <th className="pb-1 font-medium">Pars</th>
            <th className="pb-1 font-medium">Won</th>
          </tr>
        </thead>
        <tbody>
          {teams.flatMap((team, ti) => team.playerIds.map(pid => {
            const played = Array.from({ length: 18 }, (_, i) => i + 1).filter(h => match.scores[pid]?.[h - 1] != null)
            const gross = played.reduce((a, h) => a + match.scores[pid]![h - 1]!, 0)
            const par = played.reduce((a, h) => a + holePar(match, h), 0)
            const net = gross - played.reduce((a, h) => a + strokesFor(match, pid, h), 0)
            const birdies = played.filter(h => match.scores[pid]![h - 1]! < holePar(match, h)).length
            const pars = played.filter(h => match.scores[pid]![h - 1]! === holePar(match, h)).length
            const won = played.filter(h => st.holes[h - 1] === ti && match.scores[pid]![h - 1]! - strokesFor(match, pid, h) === bestBall(match, team, h)).length
            return (
              <tr key={pid}>
                <td className="py-0.5 text-left font-semibold">
                  <span className="flex items-center gap-2"><span className={cn('h-2 w-2 shrink-0 rounded-full', ti === 0 ? 'bg-[#2563eb]' : 'bg-[#ea580c]')} /><span className="truncate">{name(pid)}</span></span>
                </td>
                <td className="text-center">{played.length ? gross : '–'}{played.length > 0 && <span className="text-muted-foreground"> ({fmt(gross - par)})</span>}</td>
                <td className="text-center">{played.length ? net : '–'}</td>
                <td className="text-center">{birdies}</td>
                <td className="text-center">{pars}</td>
                <td className="text-center font-semibold">{won}</td>
              </tr>
            )
          }))}
        </tbody>
      </table>
    </div>
  )
}

// The other nine on one line: each player's score for it and where the match stood after it.
function Folded({ start, label, match, teams, season, st, onOpen }: { start: number; label: string; match: Match; teams: [Team, Team]; season: Season; st: ReturnType<typeof matchState>; onOpen: () => void }) {
  const range = Array.from({ length: 9 }, (_, i) => start + i)
  const name = (id: string) => season.players.find(p => p.id === id)?.name.split(' ').slice(-1)[0] ?? '—'
  const rows = teams.flatMap((t, ti) => t.playerIds.map(pid => {
    const got = range.map(i => match.scores[pid]?.[i]).filter((g): g is number => g != null)
    return { pid, ti, played: got.length, gross: got.reduce((a, b) => a + b, 0) }
  }))
  const started = rows.some(r => r.played)
  // Match status after the last hole of this nine that was played.
  let lead = 0, last = -1
  st.holes.forEach((h, i) => { if (i <= start + 8 && h != null) { if (h === 0) lead++; else if (h === 1) lead--; last = i } })
  const status = last < start ? '' : lead === 0 ? 'All square' : `${teamLabel(teams[lead > 0 ? 0 : 1], season)} ${Math.abs(lead)} up`
  return (
    <button onClick={onOpen} aria-expanded="false" aria-label={`Show ${label.toLowerCase()}`} className="w-full rounded-2xl border bg-card px-3 py-2.5 text-left active:bg-secondary">
      <span className="flex items-center gap-2">
        <span className="text-[13px] font-bold">{label}</span>
        {status && <span className={cn('min-w-0 flex-1 truncate text-right text-[12px] font-semibold', lead > 0 ? COLORS[0] : lead < 0 ? COLORS[1] : 'text-muted-foreground')}>{status}</span>}
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground', !status && 'ml-auto')} />
      </span>
      {started ? (
        <span className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[12px]">
          {rows.map(r => (
            <span key={r.pid} className="flex items-center gap-1">
              <span className={cn('font-medium', COLORS[r.ti])}>{name(r.pid)}</span>
              <span className="tabular font-bold">{r.played ? r.gross : '–'}</span>
            </span>
          ))}
        </span>
      ) : (
        <span className="mt-0.5 block text-[13px] text-muted-foreground">No holes yet · tap to show</span>
      )}
    </button>
  )
}

function Nine({ start, match, teams, season, st, onHole, legend }: { start: number; match: Match; teams: [Team, Team]; season: Season; st: ReturnType<typeof matchState>; onHole?: (hole: number) => void; legend?: boolean }) {
  const holes = Array.from({ length: 9 }, (_, i) => start + i + 1)
  // Running match status after each hole.
  const running: string[] = []
  let lead = 0
  st.holes.forEach((h, i) => {
    if (h === 0) lead++
    else if (h === 1) lead--
    running[i] = h == null ? '' : lead === 0 ? 'AS' : `${Math.abs(lead)}${lead > 0 ? '▲' : '▼'}`
  })
  const name = (id: string) => season.players.find(p => p.id === id)?.name.split(' ').slice(-1)[0] ?? '—'
  return (
    <div className="overflow-x-auto no-scrollbar rounded-2xl border bg-card">
      <table className="w-full border-collapse text-[12px] tabular">
        <thead>
          <tr className="bg-primary text-primary-foreground">
            <th className="sticky left-0 z-10 bg-primary px-2 py-1 text-left text-[10px] font-semibold uppercase tracking-wider">{start === 0 ? 'Out' : 'In'}</th>
            {holes.map(h => <th key={h} className="px-0.5 py-1 font-semibold">{onHole ? <button onClick={() => onHole(h)} className="w-full" aria-label={`Score hole ${h}`}>{h}</button> : h}</th>)}
          </tr>
          <tr className="border-b text-[10px] text-muted-foreground">
            <td className="sticky left-0 z-10 bg-card px-2 py-1">Par</td>
            {holes.map(h => <td key={h} className="text-center">{holePar(match, h)}</td>)}
          </tr>
        </thead>
        <tbody>
          {teams.map((team, ti) => (
            <TeamRows key={team.id} ti={ti} team={team} holes={holes} match={match} name={name} label={teamLabel(team, season)} onHole={onHole} />
          ))}
          <tr className="bg-secondary/60 font-semibold">
            <td className="sticky left-0 z-10 whitespace-nowrap bg-secondary px-2 py-1 text-[11px]">Match</td>
            {holes.map(h => {
              const r = running[h - 1]
              // A solid pill in the leading team's colour (grey when all square), so it never reads as a Best score.
              return (
                <td key={h} className="py-1 text-center">
                  {r && <span className={cn('inline-flex h-[19px] min-w-[19px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none text-white', r.endsWith('▲') ? 'bg-[#2563eb]' : r.endsWith('▼') ? 'bg-[#ea580c]' : 'bg-muted-foreground/60')}>{r.replace(/[▲▼]/, '')}</span>}
                </td>
              )
            })}
          </tr>
        </tbody>
      </table>
      {legend && (
        <div aria-label="Card key" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-3 py-2 text-[12px] text-muted-foreground">
          {teams.map((t, ti) => (
            <span key={t.id} className="flex items-center gap-1"><span className={cn('h-2.5 w-2.5 rounded-full', ti === 0 ? 'bg-[#2563eb]' : 'bg-[#ea580c]')} />{teamLabel(t, season)} up</span>
          ))}
          <span className="ml-auto flex items-center gap-2">
            <span className="flex items-center gap-1"><span className="flex"><span className="h-3 w-1.5 rounded-l-[3px] bg-[#2563eb]/10" /><span className="h-3 w-1.5 rounded-r-[3px] bg-[#ea580c]/10" /></span> counting ball</span>
            <span className="flex items-center gap-1"><span className="h-[5px] w-[5px] rounded-full bg-gold" /> stroke</span>
          </span>
        </div>
      )}
    </div>
  )
}

function TeamRows({ ti, team, holes, match, name, label, onHole }: { ti: number; team: Team; holes: number[]; match: Match; name: (id: string) => string; label: string; onHole?: (h: number) => void }) {
  return (
    <>
      {team.playerIds.map(pid => (
        <tr key={pid} className="border-b">
          <td className={cn('sticky left-0 z-10 w-[5.6rem] whitespace-nowrap bg-card pl-2 pr-1 font-medium', name(pid).length > 8 && 'text-[11px]', COLORS[ti])}>
            {name(pid)}<span className="ml-1 text-[10px] text-muted-foreground">{match.players.find(p => p.playerId === pid)?.strokes ?? ''}</span>
          </td>
          {holes.map(h => {
            const g = match.scores[pid]?.[h - 1] ?? null
            const best = bestBall(match, team, h)
            const counts = g != null && best != null && g - strokesFor(match, pid, h) === best
            return (
              <td key={h} className="relative h-[30px] min-w-[26px] text-center" onClick={onHole ? () => onHole(h) : undefined}>
                <div className={cn('mx-auto grid h-[26px] w-6 place-items-center rounded-md', counts && BG[ti])}>
                  {g != null ? <ScoreMark sm gross={g} par={holePar(match, h)} /> : <span className="text-muted-foreground/40">·</span>}
                </div>
                <StrokeDots n={strokesFor(match, pid, h)} />
              </td>
            )
          })}
        </tr>
      ))}
      <tr className="border-b bg-background/40" aria-label={`${label} best ball`}>
        <td className={cn('sticky left-0 z-10 whitespace-nowrap bg-card px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider', COLORS[ti])}>Best</td>
        {holes.map(h => <td key={h} className={cn('text-center font-semibold', COLORS[ti])}>{bestBall(match, team, h) ?? ''}</td>)}
      </tr>
    </>
  )
}
