'use client'

import { formatToPar, holePar, netFor, strokesFor, teamHole } from '@/lib/best-ball'
import { ScoreMark, StrokeDots } from '@/components/score-mark'
import { cn } from '@/lib/utils'
import type { EventTeam, GolfEvent } from '@/lib/types'

// One team's card: a front-nine and back-nine grid with each player's gross, stroke dots, and the
// team's best-ball net row. Net scores that count are shaded.
export function TeamCard({ event, team, onHole }: { event: GolfEvent; team: EventTeam; onHole?: (hole: number) => void }) {
  return (
    <div className="space-y-3">
      {[0, 9].map(start => <Nine key={start} start={start} event={event} team={team} onHole={onHole} />)}
    </div>
  )
}

function Nine({ start, event, team, onHole }: { start: number; event: GolfEvent; team: EventTeam; onHole?: (hole: number) => void }) {
  const holes = Array.from({ length: 9 }, (_, i) => start + i + 1)
  const need = Math.min(event.bestBalls, team.playerIds.length)
  const counting = (hole: number) => {
    const nets = team.playerIds.map(id => ({ id, n: netFor(event, id, hole) })).filter(x => x.n != null).sort((a, b) => a.n! - b.n!)
    return new Set(nets.length >= need ? nets.slice(0, need).map(x => x.id) : [])
  }
  const counts = holes.map(counting)
  const teamScores = holes.map(h => teamHole(event, team, h))
  const played = teamScores.filter((s): s is number => s != null)
  const parSum = holes.reduce((a, h, i) => a + (teamScores[i] != null ? holePar(event, h) * need : 0), 0)
  const cell = 'relative h-9 min-w-[30px] text-center'
  return (
    <div className="overflow-x-auto no-scrollbar rounded-2xl border bg-card">
      <table className="w-full border-collapse text-[13px] tabular">
        <thead>
          <tr className="bg-primary text-primary-foreground">
            <th className="sticky left-0 z-10 bg-primary px-2 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wider">{start === 0 ? 'Out' : 'In'}</th>
            {holes.map(h => (
              <th key={h} className="px-0.5 py-1.5 font-semibold">
                {onHole ? <button onClick={() => onHole(h)} className="w-full" aria-label={`Score hole ${h}`}>{h}</button> : h}
              </th>
            ))}
            <th className="px-1.5 py-1.5 font-semibold">Tot</th>
          </tr>
          <tr className="border-b text-[11px] text-muted-foreground">
            <td className="sticky left-0 z-10 bg-card px-2 py-1">Par</td>
            {holes.map(h => <td key={h} className="text-center">{holePar(event, h)}</td>)}
            <td className="text-center">{holes.reduce((a, h) => a + holePar(event, h), 0)}</td>
          </tr>
        </thead>
        <tbody>
          {team.playerIds.map(pid => {
            const ep = event.players.find(p => p.playerId === pid)
            const row = event.scores[pid] ?? []
            const gross = holes.map(h => row[h - 1] ?? null)
            const sum = gross.reduce<number>((a, g) => a + (g ?? 0), 0)
            return (
              <tr key={pid} className="border-b">
                <td className="sticky left-0 z-10 max-w-[96px] truncate bg-card px-2 font-medium">
                  {ep?.name.split(' ')[0] ?? '—'}<span className="ml-1 text-[11px] text-muted-foreground">{ep?.playingHandicap ?? ''}</span>
                </td>
                {holes.map((h, i) => (
                  <td key={h} className={cell} onClick={onHole ? () => onHole(h) : undefined}>
                    <div className={cn('mx-auto grid h-8 w-8 place-items-center rounded-md', counts[i].has(pid) && 'bg-gold-soft')}>
                      {gross[i] != null ? <ScoreMark gross={gross[i]!} par={holePar(event, h)} /> : <span className="text-muted-foreground/40">·</span>}
                    </div>
                    <StrokeDots n={strokesFor(event, pid, h)} />
                  </td>
                ))}
                <td className="text-center font-semibold">{sum || ''}</td>
              </tr>
            )
          })}
          <tr className="bg-secondary/60 font-semibold">
            <td className="sticky left-0 z-10 whitespace-nowrap bg-secondary px-2 py-1.5 text-[12px]">Net</td>
            {teamScores.map((s, i) => <td key={i} className="text-center text-primary">{s ?? ''}</td>)}
            <td className="text-center text-primary">{played.length ? formatToPar(played.reduce((a, b) => a + b, 0) - parSum) : ''}</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}
