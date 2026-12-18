'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { RefreshCw } from 'lucide-react'
import { Header, Section, Spinner } from '@/components/shell'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PinGate } from '@/components/commish/pin-gate'
import { seasonEvents } from '@/lib/events'
import { CoursePicker } from '@/components/commish/course-picker'
import { api } from '@/lib/client'
import { resolveBracket, teamLabel } from '@/lib/bracket'
import type { Match, Season } from '@/lib/types'

export default function EditMatch({ params }: { params: { id: string } }) {
  return (
    <main className="pb-10">
      <Header small back="/commish" sub="Commissioner" title="Match setup" />
      <div className="mx-auto max-w-lg space-y-6 px-4 pt-5"><PinGate><Editor id={params.id} /></PinGate></div>
    </main>
  )
}

function Editor({ id }: { id: string }) {
  const [season, setSeason] = useState<Season | null>(null)
  const [matches, setMatches] = useState<Match[]>([])
  const [msg, setMsg] = useState('')
  useEffect(() => { api.season().then(r => { setSeason(r.season); setMatches(r.matches) }, e => setMsg(e.message)) }, [])
  if (!season) return msg ? <p className="text-sm text-destructive">{msg}</p> : <Spinner />
  const view = resolveBracket(season, matches).find(v => v.slot.id === id)
  if (!view) return <p className="text-sm">No such match.</p>
  const m = view.match
  const save = async (patch: Record<string, unknown>) => {
    setMsg('')
    try { const { match } = await api.saveMatch(id, patch); setMatches(ms => [...ms.filter(x => x.id !== id), match]) } catch (e) { setMsg((e as Error).message) }
  }
  const ready = view.teams[0] && view.teams[1]
  return (
    <>
      {msg && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{msg}</p>}
      <Section title={`${view.slot.label} · ${view.slot.round}`}>
        <Card className="space-y-3 p-4">
          <p className="font-semibold">{view.teams.map(t => teamLabel(t, season)).join(' vs ')}</p>
          {/* One per row: iPhone's date box won't shrink to share a row. */}
          <label className="block text-sm font-medium">Date
            <Input aria-label="Match date" type="date" className="mt-1 block w-full min-w-0 appearance-none text-left" defaultValue={m.date ?? ''} onBlur={e => (e.target.value || null) !== m.date && save({ date: e.target.value || null })} />
          </label>
          <label className="block text-sm font-medium">Where
            <Input aria-label="Venue" className="mt-1" placeholder="Venue" defaultValue={m.venue} onBlur={e => e.target.value !== m.venue && save({ venue: e.target.value })} />
          </label>
          {ready && <Link className="block text-sm font-semibold text-primary" href={`/matches/${id}`}>Open the card to enter or fix scores</Link>}
        </Card>
      </Section>
      <Section title="Course">
        <Card className="space-y-3 p-4">
          {(() => {
            const ev = seasonEvents(season).find(e => e.slots.includes(id) && e.course)
            return ev?.course && ev.course.name + ev.course.tee !== (m.course ? m.course.name + m.course.tee : '')
              ? <button onClick={() => save({ course: ev.course, venue: m.venue || ev.venue })} className="w-full rounded-xl border border-gold/50 bg-gold-soft/50 px-3 py-2.5 text-left text-sm active:bg-gold-soft"><span className="font-semibold">Use {ev.name}&rsquo;s course</span><span className="block text-xs text-muted-foreground">{ev.course.name} · {ev.course.tee} tees</span></button>
              : null
          })()}
          <CoursePicker value={m.course} onSave={course => save({ course })} />
        </Card>
      </Section>
      {ready && m.players.length > 0 && (
        <Section title="Strokes (frozen)" action={<button onClick={() => confirm('Pull every player’s current index from the roster?') && save({ refreezeHandicaps: true })} className="flex items-center gap-1 text-sm font-semibold text-primary"><RefreshCw className="h-3.5 w-3.5" />From roster</button>}>
          <Card className="overflow-hidden">
            <table className="w-full text-sm tabular">
              <thead><tr className="border-b text-[11px] uppercase tracking-wider text-muted-foreground"><th className="py-2 pl-4 text-left font-semibold">Player</th><th className="font-semibold">Index</th><th className="font-semibold">Course</th><th className="pr-4 font-semibold">Gets</th></tr></thead>
              <tbody>
                {m.players.map(p => (
                  <tr key={p.playerId} className="border-b last:border-0">
                    <td className="py-1.5 pl-4">{p.name}</td><td className="text-center">{p.handicapIndex ?? '–'}</td><td className="text-center">{p.courseHandicap}</td>
                    <td className="pr-4 text-center"><Input aria-label={`${p.name} strokes`} inputMode="numeric" className="mx-auto h-9 w-14 text-center" defaultValue={p.strokes} key={p.strokes}
                      onBlur={e => Number(e.target.value) !== p.strokes && save({ strokes: { [p.playerId]: Number(e.target.value) } })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <p className="px-1 text-xs text-muted-foreground">Course handicap = index × slope ÷ 113 + (rating − par). Gets = course × {season.allowance}%, off the low man.</p>
        </Section>
      )}
      {ready && (
        <Section title="Result override">
          <Card className="space-y-2 p-4">
            <p className="text-xs text-muted-foreground">For a playoff after all square, a concession or a forfeit. Overrides the card.</p>
            <div className="grid gap-2">
              {view.teams.map(t => t && (
                <Button key={t.id} variant={m.winnerOverride === t.id ? 'default' : 'outline'} onClick={() => save({ winnerOverride: m.winnerOverride === t.id ? null : t.id })}>
                  {m.winnerOverride === t.id ? '✓ ' : ''}{teamLabel(t, season)} won
                </Button>
              ))}
            </div>
          </Card>
        </Section>
      )}
    </>
  )
}
