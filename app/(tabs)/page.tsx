'use client'

import { useState } from 'react'
import { Trophy } from 'lucide-react'
import { Section, Spinner } from '@/components/shell'
import { Card } from '@/components/ui/card'
import { MatchList, MatchRow } from '@/components/match-row'
import { Bracket } from '@/components/bracket'
import { champion, teamLabel } from '@/lib/bracket'
import { useSeason } from '@/lib/use-season'
import { cn } from '@/lib/utils'

export default function BracketTab() {
  const { data, error, views } = useSeason()
  const [side, setSide] = useState<'winners' | 'losers'>('winners')
  const champ = data ? champion(views) : null
  const live = views.filter(v => v.needed && v.state && !v.state.decided && v.state.thru > 0)
  if (error) return <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
  if (!data) return <Spinner />
  if (data.season.teams.length < 8) return <Card className="p-5 text-sm text-muted-foreground">The draw isn&rsquo;t set yet. The commissioner sets the eight teams from the gear icon.</Card>
  return (
    <div className="space-y-5">
      {champ && (
        <Card className="fairway flex items-center gap-3 p-5 text-primary-foreground">
          <Trophy className="h-8 w-8 text-gold-soft" />
          <div><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-soft/80">{data.season.year} Champions</p><p className="font-display text-2xl">{teamLabel(champ, data.season)}</p></div>
        </Card>
      )}
      {live.length > 0 && (
        <Section title="On the course">
          <MatchList>{live.map(v => <MatchRow key={v.slot.id} v={v} season={data.season} />)}</MatchList>
        </Section>
      )}
      <section className="space-y-3">
        <div role="tablist" className="grid grid-cols-2 rounded-full border bg-secondary/60 p-1">
          {(['winners', 'losers'] as const).map(s => (
            <button key={s} role="tab" aria-selected={side === s} onClick={() => setSide(s)}
              className={cn('rounded-full py-1.5 text-sm font-semibold transition-colors', side === s ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground')}>
              {s === 'winners' ? 'Winners bracket' : 'Losers bracket'}
            </button>
          ))}
        </div>
        <Bracket views={views} season={data.season} side={side} />
        <p className="text-center text-[12px] text-muted-foreground">Swipe sideways for later rounds · tap a match for the card</p>
      </section>
    </div>
  )
}
