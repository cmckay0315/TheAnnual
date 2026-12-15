'use client'

import { Spinner } from '@/components/shell'
import { MatchList, MatchRow } from '@/components/match-row'
import { SLOTS, type SlotView } from '@/lib/bracket'
import { formatDate } from '@/lib/client'
import { useSeason } from '@/lib/use-season'
import { cn } from '@/lib/utils'

// The season as a schedule: each round is an event with its date, course and matches.
export default function EventsTab() {
  const { data, error, views } = useSeason()
  if (error) return <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
  if (!data) return <Spinner />
  const rounds = Array.from(new Set(SLOTS.map(s => s.round)))
  const events = rounds.map(r => ({ round: r, views: views.filter(v => v.slot.round === r) }))
  return (
    <div className="space-y-6">
      {events.map(e => <Event key={e.round} round={e.round} views={e.views} season={data.season} />)}
    </div>
  )
}

function Event({ round, views, season }: { round: string; views: SlotView[]; season: Parameters<typeof MatchRow>[0]['season'] }) {
  const dates = Array.from(new Set(views.map(v => v.match.date).filter(Boolean))) as string[]
  const venues = Array.from(new Set(views.map(v => v.match.venue).filter(Boolean)))
  const done = views.every(v => !v.needed || v.state?.decided)
  const live = views.some(v => v.state && !v.state.decided && v.state.thru > 0)
  return (
    <section aria-label={round} className={cn('pt-2', !views.some(v => v.needed) && 'opacity-60')}>
      <div className="mb-2 flex items-end justify-between gap-3 border-b border-gold/40 px-0.5 pb-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">{dates.length ? dates.map(d => formatDate(d)).join(' · ') : 'Date TBD'}</p>
          <h2 className="font-display text-[24px] leading-tight text-primary">{round}</h2>
          <p className="truncate font-display text-[14px] italic text-muted-foreground">{venues.length ? venues.join(' · ') : 'Course TBD'}</p>
        </div>
        {live ? <span className="mb-1 flex shrink-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-positive"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-positive" />Live</span>
          : done ? <span className="mb-1 shrink-0 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Complete</span> : null}
      </div>
      <MatchList>{views.map(v => <MatchRow key={v.slot.id} v={v} season={season} />)}</MatchList>
    </section>
  )
}
