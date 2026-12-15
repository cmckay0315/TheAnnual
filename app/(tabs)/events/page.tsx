'use client'

import { Spinner } from '@/components/shell'
import { MatchList, MatchRow } from '@/components/match-row'
import { seasonEvents, showIndex } from '@/lib/events'
import { useSeason } from '@/lib/use-season'
import type { Season, SeasonEvent } from '@/lib/types'
import type { SlotView } from '@/lib/bracket'

// The season's events: where and when, the course, the story, the handicap rules and the matches.
export default function EventsTab() {
  const { data, error, views } = useSeason()
  if (error) return <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
  if (!data) return <Spinner />
  return (
    <div className="space-y-10">
      {seasonEvents(data.season).map(e => <Event key={e.id} e={e} season={data.season} views={views.filter(v => e.slots.includes(v.slot.id))} />)}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-1 py-2.5 text-center">
      <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-display text-[19px] leading-none text-primary tabular">{value}</p>
    </div>
  )
}

function Event({ e, season, views }: { e: SeasonEvent; season: Season; views: SlotView[] }) {
  const c = e.course
  const live = views.some(v => v.state && !v.state.decided && v.state.thru > 0)
  const shown = views.filter(v => v.needed || v.slot.id !== 'F2')
  return (
    <article aria-label={e.name} className="space-y-4">
      <header className="text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-gold">{[e.when, season.year && !e.when.includes(String(season.year)) ? season.year : ''].filter(Boolean).join(' ')}</p>
        <h2 className="font-display text-[34px] leading-tight text-primary">{e.name}</h2>
        <p className="font-display text-[16px] italic text-muted-foreground">{e.venue}</p>
        {live && <p className="mt-1 flex items-center justify-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-positive"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-positive" />Under way</p>}
      </header>

      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="border-b px-4 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">The course</p>
          <p className="font-display text-[18px] leading-tight text-primary">{c ? c.name : e.venue.split(',')[0]}</p>
          <p className="text-[13px] text-muted-foreground">{c ? `${c.tee} tees` : 'Tees to be set by the commissioner'}</p>
        </div>
        {c && (
          <div className="grid grid-cols-4 divide-x">
            <Stat label="Par" value={String(c.par)} />
            <Stat label="Yards" value={c.yards ? c.yards.toLocaleString() : '—'} />
            <Stat label="Rating" value={c.rating.toFixed(1)} />
            <Stat label="Slope" value={String(c.slope)} />
          </div>
        )}
        <div className="grid grid-cols-3 divide-x border-t bg-secondary/30">
          <Stat label="Max index" value={season.maxIndex != null ? showIndex(season.maxIndex) : 'None'} />
          <Stat label="Allowance" value={`${season.allowance}%`} />
          <Stat label="Format" value="Best ball" />
        </div>
      </section>

      {e.about && (
        <section className="space-y-3 px-1">
          {e.about.split(/\n\s*\n/).map((para, i) => (
            <p key={i} className={i === 0 ? 'text-[15px] leading-relaxed first-letter:float-left first-letter:mr-1.5 first-letter:font-display first-letter:text-[44px] first-letter:leading-[0.85] first-letter:text-primary' : 'text-[15px] leading-relaxed'}>{para}</p>
          ))}
        </section>
      )}

      {shown.length > 0 && (
        <section className="space-y-1.5">
          <h3 className="px-0.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Matches</h3>
          <MatchList>{shown.map(v => <MatchRow key={v.slot.id} v={v} season={season} />)}</MatchList>
        </section>
      )}
    </article>
  )
}
