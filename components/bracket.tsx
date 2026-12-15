'use client'

import Link from 'next/link'
import { sourceLabel, teamLabel, type SlotView } from '@/lib/bracket'
import { cn } from '@/lib/utils'
import type { Season } from '@/lib/types'

// The bracket as a drawing: rounds in columns, each match a box, lines joining a match to the
// one its winner plays in next. Scrolls sideways on a phone.
type Col = { title: string; ids: string[]; join?: 'pair' | 'straight' }

const WINNERS: Col[] = [
  { title: 'Opening day', ids: ['W1A', 'W1B', 'W1C', 'W1D'] },
  { title: 'Semifinals', ids: ['W2A', 'W2B'], join: 'pair' },
  { title: 'Winners final', ids: ['W3'], join: 'pair' },
  { title: 'The Final', ids: ['F1'], join: 'straight' },
  { title: 'If needed', ids: ['F2'], join: 'straight' },
]
const LOSERS: Col[] = [
  { title: 'Round 1', ids: ['L1A', 'L1B'] },
  { title: 'Round 2', ids: ['L2A', 'L2B'], join: 'straight' },
  { title: 'Semifinal', ids: ['L3'], join: 'pair' },
  { title: 'Losers final', ids: ['L4'], join: 'straight' },
]

const ROW = 40 // px per grid row; a first-round box spans two

export function Bracket({ views, season }: { views: SlotView[]; season: Season }) {
  return (
    <div className="space-y-5">
      <Tree title="Winners bracket" cols={WINNERS} rows={8} views={views} season={season} />
      <Tree title="Losers bracket" cols={LOSERS} rows={4} views={views} season={season} />
    </div>
  )
}

function Tree({ title, cols, rows, views, season }: { title: string; cols: Col[]; rows: number; views: SlotView[]; season: Season }) {
  return (
    <div>
      <p className="mb-1.5 flex items-center gap-2 px-1 text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground"><span className="text-gold">◆</span>{title}</p>
      <div className="-mx-4 overflow-x-auto no-scrollbar px-4 pb-1">
        <div className="flex gap-5" style={{ width: 'max-content' }}>
          {cols.map((col, ci) => (
            <div key={col.title} className="w-[156px] shrink-0">
              <p className="mb-1 truncate px-0.5 text-[11px] font-semibold text-muted-foreground">{col.title}</p>
              <div className="grid" style={{ gridTemplateRows: `repeat(${rows}, ${ROW}px)` }}>
                {col.ids.map((id, i) => {
                  const span = rows / col.ids.length
                  const v = views.find(x => x.slot.id === id)!
                  return (
                    <div key={id} className="relative flex items-center" style={{ gridRow: `${i * span + 1} / span ${span}` }}>
                      {/* Line in from the previous round: a bracket joining two feeders, or a straight line. */}
                      {ci > 0 && col.join === 'pair' && (
                        <span aria-hidden className="absolute -left-[11px] w-[11px] border-y border-r border-border" style={{ top: '25%', bottom: '25%' }} />
                      )}
                      {ci > 0 && <span aria-hidden className="absolute -left-[10px] top-1/2 w-[10px] border-t border-border" />}
                      {/* Line out to the next round. */}
                      {ci < cols.length - 1 && <span aria-hidden className="absolute -right-[10px] top-1/2 w-[10px] border-t border-border" />}
                      <Box v={v} season={season} />
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Box({ v, season }: { v: SlotView; season: Season }) {
  const st = v.state
  const live = st && !st.decided && st.thru > 0
  const leader = st && st.lead !== 0 ? (st.lead > 0 ? 0 : 1) : null
  const short = (i: 0 | 1) => {
    const t = v.teams[i]
    return t ? teamLabel(t, season) : sourceLabel(v.slot, i)
  }
  return (
    <Link href={`/matches/${v.slot.id}`} aria-label={`${v.slot.label}: ${teamLabel(v.teams[0], season)} v ${teamLabel(v.teams[1], season)}`}
      className={cn('block w-full rounded-lg border bg-card px-2 py-1 shadow-[0_1px_0_rgba(20,32,26,0.04)] active:bg-secondary', live && 'border-positive', !v.needed && 'opacity-45')}>
      {([0, 1] as const).map(i => {
        const t = v.teams[i]
        const won = !!(t && v.winner?.id === t.id)
        const lost = !!(t && v.loser?.id === t.id)
        return (
          <p key={i} className={cn('flex items-center gap-1 text-[12.5px] leading-[18px]', won && 'font-bold', lost && 'text-muted-foreground line-through decoration-muted-foreground/40', !t && 'italic text-muted-foreground/70')}>
            {t && <span className="w-2.5 shrink-0 text-[10px] text-muted-foreground tabular">{t.seed}</span>}
            <span className="min-w-0 flex-1 truncate">{short(i)}</span>
            {won && st?.result && <span className="shrink-0 text-[10.5px] font-semibold text-gold">{st.result === 'Won in playoff' ? 'PO' : st.result === 'Won' ? 'W' : st.result}</span>}
            {live && leader === i && <span className="shrink-0 text-[10.5px] font-bold text-positive">{Math.abs(st!.lead)}▲</span>}
          </p>
        )
      })}
      <p className="truncate text-[10px] text-muted-foreground">
        {v.slot.label.replace('Match ', 'M')}{live ? ` · thru ${st!.thru}` : st?.needsPlayoff ? ' · playoff' : ''}{v.match.date && !st?.decided && !live ? ` · ${v.match.date.slice(5).replace('-', '/')}` : ''}
      </p>
    </Link>
  )
}
