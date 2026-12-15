'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Settings, Trophy } from 'lucide-react'
import { Banner, Section, Spinner } from '@/components/shell'
import { Card } from '@/components/ui/card'
import { MatchList, MatchRow } from '@/components/match-row'
import { Bracket } from '@/components/bracket'
import { api } from '@/lib/client'
import { cacheSeason, cachedSeason } from '@/lib/pending-holes'
import { champion, losses, resolveBracket, teamLabel } from '@/lib/bracket'
import { cn } from '@/lib/utils'
import type { Match, Season } from '@/lib/types'

type Data = { season: Season; matches: Match[] }

export default function Home() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const c = cachedSeason<Data>()
    if (c) setData(c)
    api.season().then(d => { cacheSeason(d); setData(d) }, e => { if (!c) setError(e.message) })
  }, [])

  const views = data ? resolveBracket(data.season, data.matches) : []
  const champ = data ? champion(views) : null
  // Matches being played now, then the next ones with both teams known (soonest date first).
  const soon = views.filter(v => v.needed && v.teams[0] && v.teams[1] && !v.state?.decided)
    .sort((a, b) => (b.state?.thru ? 1 : 0) - (a.state?.thru ? 1 : 0) || (a.match.date ?? '9').localeCompare(b.match.date ?? '9')).slice(0, 4)
  return (
    <main className="pb-10">
      <header>
        <Banner right={<Link href="/commish" aria-label="Commissioner" className="grid h-9 w-9 place-items-center rounded-full bg-secondary/80 text-primary active:bg-border"><Settings className="h-[18px] w-[18px]" /></Link>} />
        <p className="mt-1.5 text-center text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">{data ? `${data.season.year} · Eight teams · Double elimination` : '\u00a0'}</p>
      </header>
      <div className="mx-auto max-w-lg space-y-6 px-5 pt-5">
        {error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {!data && !error && <Spinner />}
        {data && data.season.teams.length < 8 && <Card className="p-5 text-sm text-muted-foreground">The draw isn&rsquo;t set yet. The commissioner sets the eight teams from the gear icon.</Card>}
        {champ && data && (
          <Card className="fairway flex items-center gap-3 p-5 text-primary-foreground">
            <Trophy className="h-8 w-8 text-gold-soft" />
            <div><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-soft/80">{data.season.year} Champions</p><p className="font-display text-2xl">{teamLabel(champ, data.season)}</p></div>
          </Card>
        )}
        {data && data.season.teams.length === 8 && (
          <>
            <Bracket views={views} season={data.season} />
            {soon.length > 0 && (
              <Section title="Live & up next">
                <MatchList>{soon.map(v => <MatchRow key={v.slot.id} v={v} season={data.season} />)}</MatchList>
              </Section>
            )}
            <Section title="Teams">
              <div className="divide-y overflow-hidden rounded-2xl border bg-card shadow-sm">
                {[...data.season.teams].sort((a, b) => a.seed - b.seed).map(t => {
                  const l = losses(views, t.id)
                  return (
                    <div key={t.id} className={cn('flex items-center gap-3 px-3.5 py-2', l >= 2 && 'opacity-55')}>
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[12px] font-semibold text-muted-foreground tabular">{t.seed}</span>
                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate font-display text-[17px] leading-tight text-primary', l >= 2 && 'line-through decoration-1')}>{teamLabel(t, data.season)}</p>
                        {t.name && <p className="truncate text-[13px] text-muted-foreground">{t.playerIds.map(id => data.season.players.find(p => p.id === id)?.name).join(' & ')}</p>}
                      </div>
                      {l > 0 && <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide', l >= 2 ? 'bg-secondary text-muted-foreground' : 'bg-gold-soft text-gold')}>{l >= 2 ? 'Out' : '1 loss'}</span>}
                    </div>
                  )
                })}
              </div>
            </Section>
          </>
        )}
      </div>
    </main>
  )
}
