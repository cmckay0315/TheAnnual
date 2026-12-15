'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Settings } from 'lucide-react'
import { Header, Section, Spinner, StatusBadge } from '@/components/shell'
import { Card } from '@/components/ui/card'
import { api, formatDate } from '@/lib/client'
import { formatToPar, leaderboard, seasonStandings } from '@/lib/best-ball'
import { cn } from '@/lib/utils'
import type { GolfEvent, Season } from '@/lib/types'

export default function Home() {
  const [data, setData] = useState<{ season: Season; events: GolfEvent[] } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { api.season().then(setData, e => setError(e.message)) }, [])

  const standings = data ? seasonStandings(data.season, data.events) : []
  const finals = data?.events.filter(e => e.status === 'final').length ?? 0
  return (
    <main className="pb-10">
      <Header sub="Season standings" title={data?.season.name ?? 'The Annual'}
        right={<Link href="/commish" aria-label="Commissioner" className="grid h-10 w-10 place-items-center rounded-full active:bg-white/10"><Settings className="h-5 w-5" /></Link>} />
      <div className="mx-auto max-w-lg space-y-6 px-4 pt-5">
        {error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {!data && !error && <Spinner />}
        {data && (
          <>
            <Section title="Events">
              {data.events.length === 0 && <Card className="p-5 text-sm text-muted-foreground">No events yet. The commissioner adds them from the gear icon.</Card>}
              <div className="space-y-2">
                {data.events.map(e => <EventRow key={e.id} event={e} />)}
              </div>
            </Section>
            <Section title="Standings" action={<span className="text-xs text-muted-foreground">{finals} final{finals === 1 ? '' : 's'}{data.season.bestOf ? ` · best ${data.season.bestOf}` : ''}</span>}>
              <Card className="overflow-hidden">
                {standings.length === 0 ? <p className="p-5 text-sm text-muted-foreground">No players yet.</p> : (
                  <table className="w-full text-[14px] tabular" aria-label="Season standings">
                    <thead><tr className="border-b text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="w-10 py-2 pl-4 text-left font-semibold">Pos</th><th className="text-left font-semibold">Player</th>
                      <th className="font-semibold">Ev</th><th className="font-semibold">W</th><th className="pr-4 text-right font-semibold">Pts</th>
                    </tr></thead>
                    <tbody>
                      {standings.map(s => (
                        <tr key={s.playerId} className="border-b last:border-0">
                          <td className="py-2.5 pl-4 text-muted-foreground">{s.played ? (standings.filter(o => o.position === s.position).length > 1 ? `T${s.position}` : s.position) : '–'}</td>
                          <td className="font-medium">{s.name}</td>
                          <td className="text-center text-muted-foreground">{s.played}</td>
                          <td className="text-center text-muted-foreground">{s.wins || ''}</td>
                          <td className={cn('pr-4 text-right font-display text-[17px]', s.position === 1 && s.points > 0 && 'text-gold')}>{s.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Card>
            </Section>
          </>
        )}
      </div>
    </main>
  )
}

function EventRow({ event }: { event: GolfEvent }) {
  const lead = event.status !== 'setup' ? leaderboard(event).find(l => l.thru > 0) : null
  return (
    <Link href={`/events/${event.id}`}>
      <Card className="flex items-center gap-3 px-4 py-3 active:bg-secondary">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{event.name}</p>
          <p className="truncate text-sm text-muted-foreground">{formatDate(event.date)}{event.course ? ` · ${event.course.name}` : ''}</p>
          {lead && <p className="truncate text-sm"><span className="text-gold">◆</span> {event.status === 'final' ? 'Won by' : 'Leading'} {lead.team.name} {formatToPar(lead.toPar)}</p>}
        </div>
        <StatusBadge status={event.status} />
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </Card>
    </Link>
  )
}
