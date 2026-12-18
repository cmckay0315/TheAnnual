'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { holePar, holeSI, netFor, strokesFor } from '@/lib/match-play'
import { cn } from '@/lib/utils'
import type { Match, Player } from '@/lib/types'

// The bottom sheet for scoring one hole (after The Wager's): a stepper per player, starting at par.
export function ScoreSheet({ event, team, roster, hole, setHole, open, onClose, onSave }: {
  event: Match; team: { playerIds: string[] }; roster: Player[]; hole: number; setHole: (h: number) => void; open: boolean; onClose: () => void
  onSave: (hole: number, scores: Record<string, number | null>) => void
}) {
  const par = holePar(event, hole)
  const si = holeSI(event, hole)
  const [vals, setVals] = useState<Record<string, number | null>>({})
  // Load the hole's saved scores when the hole changes or the sheet opens, not when a background
  // save comes back (that would wipe what's being typed on the next hole).
  const latest = useRef(event.scores)
  latest.current = event.scores
  const ids = team.playerIds.join()
  useEffect(() => {
    setVals(Object.fromEntries(ids.split(',').map(id => [id, latest.current[id]?.[hole - 1] ?? null])))
  }, [hole, open, ids])
  const bump = (id: string, d: number) => setVals(v => ({ ...v, [id]: Math.min(15, Math.max(1, (v[id] ?? par) + (v[id] == null ? 0 : d))) }))
  const allIn = team.playerIds.every(id => vals[id] != null)
  return (
    <div className={cn('fixed inset-0 z-40', open ? 'visible' : 'invisible pointer-events-none')} aria-hidden={!open}>
      <div onClick={onClose} className={cn('absolute inset-0 bg-black/40 transition-opacity', open ? 'opacity-100' : 'opacity-0')} />
      <div role="dialog" aria-modal="true" aria-label={`Score hole ${hole}`}
        className={cn('absolute inset-x-0 bottom-0 mx-auto max-h-[88vh] max-w-lg overflow-y-auto rounded-t-3xl bg-card shadow-2xl transition-transform duration-300 pb-safe', open ? 'translate-y-0' : 'translate-y-full')}>
        <div className="sticky top-0 z-10 bg-card px-4 pb-2 pt-2.5">
          <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-muted-foreground/25" />
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" className="h-9 w-9" aria-label="Previous hole" disabled={hole <= 1} onClick={() => setHole(hole - 1)}><ChevronLeft className="h-4 w-4" /></Button>
            <div className="min-w-0 flex-1 text-center">
              <p className="font-display text-[26px] leading-none text-primary">Hole {hole}</p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Par {par} · Hcp {si}</p>
            </div>
            <Button variant="outline" size="icon" className="h-9 w-9" aria-label="Next hole" disabled={hole >= 18} onClick={() => setHole(hole + 1)}><ChevronRight className="h-4 w-4" /></Button>
            <button onClick={onClose} aria-label="Close" className="ml-1 grid h-9 w-9 place-items-center rounded-full bg-secondary text-muted-foreground"><X className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="space-y-3 px-4 pb-4">
          <div className="divide-y rounded-2xl border">
            {team.playerIds.map(id => {
              const ep = roster.find(p => p.id === id)
              const g = vals[id]
              const strokes = strokesFor(event, id, hole)
              const net = g != null ? g - strokes : null
              return (
                <div key={id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{ep?.name ?? id}</p>
                    <p className="text-xs text-muted-foreground">{strokes ? `${'●'.repeat(strokes)} ${strokes} stroke${strokes > 1 ? 's' : ''}` : 'No stroke'}{net != null ? ` · net ${net}` : ''}</p>
                  </div>
                  <Button variant="outline" size="icon" aria-label={`Lower ${ep?.name}'s score`} onClick={() => bump(id, -1)}><Minus className="h-4 w-4" /></Button>
                  <input aria-label={`${ep?.name} score`} inputMode="numeric" value={g ?? ''} placeholder="–"
                    onChange={e => { const n = parseInt(e.target.value, 10); setVals(v => ({ ...v, [id]: Number.isFinite(n) && n >= 1 && n <= 15 ? n : null })) }}
                    className="h-11 w-12 rounded-xl border bg-background text-center font-display text-2xl tabular" />
                  <Button variant="outline" size="icon" aria-label={`Raise ${ep?.name}'s score`} onClick={() => bump(id, 1)}><Plus className="h-4 w-4" /></Button>
                </div>
              )
            })}
          </div>
          <Button className="w-full" size="lg" disabled={!team.playerIds.some(id => vals[id] != null)} onClick={() => onSave(hole, vals)}>
            {allIn ? `Save hole ${hole}` : 'Save what’s entered'}
          </Button>
          {team.playerIds.some(id => netFor(event, id, hole) != null) && (
            <button className="w-full text-center text-sm font-semibold text-destructive" onClick={() => onSave(hole, Object.fromEntries(team.playerIds.map(id => [id, null])))}>Clear hole</button>
          )}
        </div>
      </div>
    </div>
  )
}
