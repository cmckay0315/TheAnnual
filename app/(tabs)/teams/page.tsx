'use client'

import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Spinner } from '@/components/shell'
import { Card } from '@/components/ui/card'
import { champion, losses, teamLabel } from '@/lib/bracket'
import { formatDate } from '@/lib/client'
import { useSeason } from '@/lib/use-season'
import { cn } from '@/lib/utils'

// Each team: seed, players and their indexes, record, and the match they play next.
export default function TeamsTab() {
  const { data, error, views } = useSeason()
  if (error) return <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
  if (!data) return <Spinner />
  const { season } = data
  if (!season.teams.length) return <Card className="p-5 text-sm text-muted-foreground">No teams yet. The commissioner sets them from the gear icon.</Card>
  const champ = data ? champion(views) : null
  return (
    <div className="space-y-2.5">
      {[...season.teams].sort((a, b) => a.seed - b.seed).map(t => {
        const l = losses(views, t.id)
        const w = views.filter(v => v.winner?.id === t.id).length
        const out = l >= 2
        const next = views.find(v => v.needed && !v.state?.decided && v.teams.some(x => x?.id === t.id))
        const opp = next?.teams.find(x => x && x.id !== t.id) ?? null
        return (
          <div key={t.id} className={cn('overflow-hidden rounded-2xl border bg-card shadow-sm', out && 'opacity-60')}>
            <div className="flex items-center gap-3 px-4 pb-2 pt-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-gold/50 font-display text-[13px] text-gold">{t.seed}</span>
              <h2 className={cn('min-w-0 flex-1 truncate font-display text-[17px] leading-tight text-primary', out && 'line-through decoration-1')}>{teamLabel(t, season)}</h2>
              <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular',
                champ?.id === t.id ? 'bg-primary text-primary-foreground' : out ? 'bg-secondary text-muted-foreground' : l === 1 ? 'bg-gold-soft text-gold' : 'bg-positive/10 text-positive')}>
                {champ?.id === t.id ? 'Champions' : out ? `Out · ${w}–${l}` : `${w}–${l}`}
              </span>
            </div>
            <div className="divide-y border-t">
              {t.playerIds.map(id => {
                const p = season.players.find(x => x.id === id)
                return (
                  <div key={id} className="flex items-center justify-between px-4 py-1.5 text-[15px]">
                    <span>{p?.name ?? '—'}</span>
                    <span className="text-[13px] text-muted-foreground tabular">{p?.handicapIndex == null ? '' : p.handicapIndex < 0 ? `+${(-p.handicapIndex).toFixed(1)}` : p.handicapIndex.toFixed(1)}</span>
                  </div>
                )
              })}
            </div>
            {next && (
              <Link href={`/matches/${next.slot.id}`} className="flex items-center gap-2 border-t bg-secondary/40 px-4 py-2 text-[13px] active:bg-secondary">
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">{next.state && next.state.thru > 0 ? 'Playing' : 'Next'}</span>
                <span className="min-w-0 flex-1 truncate">{next.slot.label} v {opp ? teamLabel(opp, season) : 'TBD'} · {formatDate(next.match.date)}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
              </Link>
            )}
          </div>
        )
      })}
    </div>
  )
}
