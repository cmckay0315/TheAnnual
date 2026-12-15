'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Settings, Trophy } from 'lucide-react'
import { Section, Spinner } from '@/components/shell'
import { Card } from '@/components/ui/card'
import { MatchRow } from '@/components/match-row'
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
  const rounds = (side: string) => Array.from(new Set(views.filter(v => v.slot.side === side).map(v => v.slot.round)))
  return (
    <main className="pb-10">
      <header className="relative bg-[#f7f6f2] pt-safe">
        <img src="/annual.jpg" alt={data?.season.name ?? 'The Annual'} className="mx-auto block w-full max-w-lg" />
        <Link href="/commish" aria-label="Commissioner" className="absolute right-3 top-[max(env(safe-area-inset-top),0.75rem)] grid h-10 w-10 place-items-center rounded-full text-primary/70 active:bg-black/5"><Settings className="h-5 w-5" /></Link>
      </header>
      <div className="mx-auto max-w-lg space-y-6 px-4 pt-5">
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
            {[['winners', 'Winners bracket'], ['losers', 'Losers bracket'], ['final', 'The Final']].map(([side, title]) => (
              <Section key={side} title={title}>
                {rounds(side).map(r => (
                  <div key={r} className="space-y-2">
                    {side !== 'final' && <p className="px-1 pt-1 text-sm font-semibold">{r}</p>}
                    {views.filter(v => v.slot.round === r).map(v => <MatchRow key={v.slot.id} v={v} season={data.season} />)}
                  </div>
                ))}
              </Section>
            ))}
            <Section title="Teams">
              <Card className="divide-y">
                {[...data.season.teams].sort((a, b) => a.seed - b.seed).map(t => {
                  const l = losses(views, t.id)
                  return (
                    <div key={t.id} className={cn('flex items-center gap-3 px-4 py-2.5', l >= 2 && 'text-muted-foreground')}>
                      <span className="w-5 text-sm text-muted-foreground tabular">{t.seed}</span>
                      <span className={cn('min-w-0 flex-1 truncate', l >= 2 && 'line-through')}>{teamLabel(t, data.season)}{t.name && <span className="block truncate text-xs text-muted-foreground no-underline">{t.playerIds.map(id => data.season.players.find(p => p.id === id)?.name).join(' & ')}</span>}</span>
                      <span className="text-xs font-semibold">{l >= 2 ? 'Out' : l === 1 ? '1 loss' : ''}</span>
                    </div>
                  )
                })}
              </Card>
            </Section>
          </>
        )}
      </div>
    </main>
  )
}
