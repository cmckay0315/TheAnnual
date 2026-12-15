import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { formatDate } from '@/lib/client'
import { teamLabel, type SlotView } from '@/lib/bracket'
import { cn } from '@/lib/utils'
import type { Season } from '@/lib/types'

// One bracket match, as a row in a grouped list: when/where on a small line, the two teams in the
// serif, and the score on the right.
export function MatchRow({ v, season }: { v: SlotView; season: Season }) {
  const { state } = v
  const live = !!(state && !state.decided && state.thru > 0)
  const leader = state && state.lead !== 0 ? (state.lead > 0 ? 0 : 1) : null
  const meta = [v.slot.label, live ? `Thru ${state!.thru}` : formatDate(v.match.date)].filter(Boolean).join(' · ')
  return (
    <Link href={`/matches/${v.slot.id}`} aria-label={`${v.slot.label}: ${teamLabel(v.teams[0], season)} v ${teamLabel(v.teams[1], season)}`}
      className={cn('flex items-center gap-3 px-3.5 py-2.5 active:bg-secondary', !v.needed && 'opacity-50')}>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          {live && <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-positive" />}
          <span className="truncate">{meta}</span>
        </p>
        {v.teams.map((t, i) => {
          const won = !!(v.winner && t && v.winner.id === t.id)
          const lost = !!(v.loser && t && v.loser.id === t.id)
          return (
            <p key={i} className={cn('flex items-baseline gap-1.5 truncate font-display text-[17px] leading-snug text-primary', lost && 'text-muted-foreground', !t && 'font-sans text-[14px] font-normal italic text-muted-foreground')}>
              {t && <span className="w-3 shrink-0 font-sans text-[11px] font-normal text-muted-foreground tabular">{t.seed}</span>}
              <span className="truncate">{teamLabel(t, season)}</span>
              {(won || (live && leader === i)) && <span className="text-[10px] text-gold">◆</span>}
            </p>
          )
        })}
      </div>
      <span className="shrink-0 text-right text-[13px] leading-tight">
        {!v.needed ? <span className="text-muted-foreground">If needed</span>
          : state?.needsPlayoff ? <span className="font-semibold text-destructive">Playoff</span>
          : state?.decided ? <span className="font-semibold">{state.result}</span>
          : live ? <span className="font-semibold text-positive">{state!.result}</span>
          : <span className="text-muted-foreground">{state ? 'First tee' : ''}</span>}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/50" />
    </Link>
  )
}

// Rows grouped in one card, the way The Wager lists rounds.
export function MatchList({ children }: { children: React.ReactNode }) {
  return <div className="divide-y overflow-hidden rounded-2xl border bg-card shadow-sm">{children}</div>
}
