import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { formatDate } from '@/lib/client'
import { teamLabel, type SlotView } from '@/lib/bracket'
import { cn } from '@/lib/utils'
import type { Season } from '@/lib/types'

// One bracket match: both teams, the score or result, and when/where.
export function MatchRow({ v, season }: { v: SlotView; season: Season }) {
  const { state } = v
  const live = state && !state.decided && state.thru > 0
  const leader = state && state.lead !== 0 ? (state.lead > 0 ? 0 : 1) : null
  const status = !state ? '' : state.decided ? state.result : live ? state.result : 'Not started'
  return (
    <Link href={`/matches/${v.slot.id}`} aria-label={`${v.slot.label}: ${teamLabel(v.teams[0], season)} v ${teamLabel(v.teams[1], season)}`}>
      <Card className={cn('flex items-center gap-3 px-4 py-3 active:bg-secondary', !v.needed && 'opacity-50')}>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{v.slot.label} · {formatDate(v.match.date)}{v.match.venue ? ` · ${v.match.venue}` : ''}</p>
          {v.teams.map((t, i) => {
            const won = v.winner && t && v.winner.id === t.id
            const lost = v.loser && t && v.loser.id === t.id
            return (
              <p key={i} className={cn('flex items-center gap-1.5 truncate text-[15px]', won && 'font-bold', lost && 'text-muted-foreground', !t && 'italic text-muted-foreground')}>
                {t && <span className="w-4 text-[11px] text-muted-foreground tabular">{t.seed}</span>}
                <span className="truncate">{teamLabel(t, season)}</span>
                {won && <span className="text-gold">◆</span>}
                {live && leader === i && <span className="text-[11px] font-bold text-positive">UP</span>}
              </p>
            )
          })}
        </div>
        <div className="text-right">
          {!v.needed ? <span className="text-xs text-muted-foreground">If needed</span>
            : <span className={cn('block text-sm font-semibold', live && 'text-positive', state?.needsPlayoff && 'text-destructive')}>{state?.needsPlayoff ? 'Playoff' : status}</span>}
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Card>
    </Link>
  )
}
