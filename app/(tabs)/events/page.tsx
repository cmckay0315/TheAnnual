'use client'

import { MapPin } from 'lucide-react'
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
    <div className="space-y-4">
      {events.map(e => <Event key={e.round} round={e.round} views={e.views} season={data.season} />)}
    </div>
  )
}

function Event({ round, views, season }: { round: string; views: SlotView[]; season: Parameters<typeof MatchRow>[0]['season'] }) {
  const dates = Array.from(new Set(views.map(v => v.match.date).filter(Boolean))) as string[]
  const venues = Array.from(new Set(views.map(v => v.match.venue).filter(Boolean)))
  const done = views.every(v => !v.needed || v.state?.decided)
  const live = views.some(v => v.state && !v.state.decided && v.state.thru > 0)
  const big = round === 'Opening day' || round === 'The Final'
  return (
    <section aria-label={round} className={cn(!views.some(v => v.needed) && 'opacity-60')}>
      <div className={cn('mb-1.5 rounded-2xl px-4 py-3', big ? 'fairway text-primary-foreground' : '')}>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className={cn('font-display text-[22px] leading-tight', big ? '' : 'text-primary')}>{round}</h2>
          <span className={cn('shrink-0 text-[10px] font-semibold uppercase tracking-[0.2em]', live ? (big ? 'text-gold-soft' : 'text-positive') : big ? 'text-gold-soft/80' : 'text-muted-foreground')}>
            {live ? 'Live' : done ? 'Final' : dates.length ? dates.map(d => formatDate(d)).join(' · ') : 'Date TBD'}
          </span>
        </div>
        <p className={cn('mt-0.5 flex items-center gap-1 text-[13px]', big ? 'text-primary-foreground/75' : 'text-muted-foreground')}>
          <MapPin className="h-3.5 w-3.5 shrink-0" />{venues.length ? venues.join(' · ') : 'Course TBD'}
        </p>
      </div>
      <MatchList>{views.map(v => <MatchRow key={v.slot.id} v={v} season={season} />)}</MatchList>
    </section>
  )
}
