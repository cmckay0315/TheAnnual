'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, RefreshCw, Shuffle, X } from 'lucide-react'
import { Header, Section, Spinner } from '@/components/shell'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PinGate } from '@/components/commish/pin-gate'
import { CoursePicker } from '@/components/commish/course-picker'
import { api, setTeamAccess } from '@/lib/client'
import { cn } from '@/lib/utils'
import type { EventTeam, GolfEvent, Season } from '@/lib/types'

export default function EditEvent({ params }: { params: { id: string } }) {
  return (
    <main className="pb-10">
      <Header back="/commish" sub="Commissioner" title="Event setup" />
      <div className="mx-auto max-w-lg space-y-6 px-4 pt-5"><PinGate><Editor id={params.id} /></PinGate></div>
    </main>
  )
}

function Editor({ id }: { id: string }) {
  const router = useRouter()
  const [event, setEvent] = useState<GolfEvent | null>(null)
  const [season, setSeason] = useState<Season | null>(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    api.event(id).then(r => setEvent(r.event), e => setMsg(e.message))
    api.season().then(r => setSeason(r.season))
  }, [id])
  if (!event || !season) return msg ? <p className="text-sm text-destructive">{msg}</p> : <Spinner />

  const save = async (patch: Record<string, unknown>) => {
    setMsg('')
    try { setEvent((await api.saveEvent(id, patch)).event) } catch (e) { setMsg((e as Error).message) }
  }
  const teams = event.teams
  const used = new Set(teams.flatMap(t => t.playerIds))
  const free = season.players.filter(p => !used.has(p.id))
  const setTeams = (next: EventTeam[]) => save({ teams: next })
  const size = event.bestBalls >= 2 ? 4 : 2
  const shuffle = () => {
    // Random teams of 2 (best ball) or 4 (best 2), from everyone on the roster.
    const ids = [...season.players.map(p => p.id)].sort(() => Math.random() - 0.5)
    const out: EventTeam[] = []
    for (let i = 0; i < ids.length; i += size) out.push({ id: `t${out.length + 1}`, name: `Team ${out.length + 1}`, playerIds: ids.slice(i, i + size), code: '' })
    if (!teams.length || confirm('Replace the current teams?')) setTeams(out)
  }

  return (
    <>
      {msg && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{msg}</p>}
      <Section title="Event">
        <Card className="space-y-3 p-4">
          <div className="grid grid-cols-[1fr_150px] gap-2">
            <Input aria-label="Event name" defaultValue={event.name} onBlur={e => e.target.value !== event.name && save({ name: e.target.value })} />
            <Input aria-label="Event date" type="date" defaultValue={event.date} onBlur={e => e.target.value !== event.date && save({ date: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1">
            {(['setup', 'live', 'final'] as const).map(s => (
              <button key={s} onClick={() => save({ status: s })} className={cn('h-10 rounded-lg text-sm font-semibold', event.status === s ? 'bg-card shadow-sm' : 'text-muted-foreground')}>
                {s === 'setup' ? 'Upcoming' : s === 'live' ? 'Live' : 'Final'}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Final locks scoring for groups and counts the event in the standings.</p>
        </Card>
      </Section>

      <Section title="Format">
        <Card className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">Net balls that count</span>
            <div className="flex gap-1">
              {[1, 2].map(n => <Button key={n} size="sm" variant={event.bestBalls === n ? 'default' : 'outline'} onClick={() => save({ bestBalls: n })}>Best {n}</Button>)}
            </div>
          </div>
          <label className="flex items-center justify-between gap-3 text-sm font-medium">Handicap allowance %
            <Input aria-label="Allowance" inputMode="numeric" className="h-10 w-20 text-center" defaultValue={event.allowance} onBlur={e => Number(e.target.value) !== event.allowance && save({ allowance: Number(e.target.value) })} />
          </label>
        </Card>
      </Section>

      <Section title="Course">
        <Card className="p-4"><CoursePicker value={event.course} onSave={course => save({ course })} /></Card>
      </Section>

      <Section title={`Teams (${teams.length})`} action={<button onClick={shuffle} className="flex items-center gap-1 text-sm font-semibold text-primary"><Shuffle className="h-3.5 w-3.5" />Random teams of {size}</button>}>
        <div className="space-y-2">
          {teams.map((t, ti) => (
            <Card key={t.id} className="space-y-2 p-3">
              <div className="flex items-center gap-2">
                <Input aria-label={`Team ${ti + 1} name`} className="h-10 flex-1" defaultValue={t.name} onBlur={e => e.target.value !== t.name && setTeams(teams.map(x => x.id === t.id ? { ...x, name: e.target.value } : x))} />
                <span className="rounded-lg bg-gold-soft px-2 py-1 font-mono text-sm tabular" aria-label={`${t.name} code`}>{t.code}</span>
                <button aria-label={`Delete ${t.name}`} className="grid h-10 w-8 place-items-center text-muted-foreground" onClick={() => confirm(`Delete ${t.name}?`) && setTeams(teams.filter(x => x.id !== t.id))}><X className="h-4 w-4" /></button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {t.playerIds.map(pid => {
                  const ep = event.players.find(p => p.playerId === pid)
                  return (
                    <span key={pid} className="flex items-center gap-1 rounded-full border bg-background/60 py-1 pl-3 pr-1 text-sm">
                      {season.players.find(p => p.id === pid)?.name}<span className="text-xs text-muted-foreground">({ep?.playingHandicap ?? '–'})</span>
                      <button aria-label="Remove from team" className="grid h-6 w-6 place-items-center" onClick={() => setTeams(teams.map(x => x.id === t.id ? { ...x, playerIds: x.playerIds.filter(i => i !== pid) } : x))}><X className="h-3 w-3" /></button>
                    </span>
                  )
                })}
                {free.length > 0 && (
                  <select aria-label={`Add player to ${t.name}`} className="h-8 rounded-full border bg-card px-2 text-sm" value="" onChange={e => e.target.value && setTeams(teams.map(x => x.id === t.id ? { ...x, playerIds: [...x.playerIds, e.target.value] } : x))}>
                    <option value="">+ Player</option>
                    {free.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                )}
              </div>
              <button className="text-xs font-semibold text-primary" onClick={() => { setTeamAccess(event.id, { teamId: t.id, code: t.code }); router.push(`/events/${event.id}`) }}>Open this card to fix scores</button>
            </Card>
          ))}
          <Button variant="outline" className="w-full" onClick={() => setTeams([...teams, { id: `t${Date.now().toString(36)}`, name: `Team ${teams.length + 1}`, playerIds: [], code: '' }])}><Plus className="mr-2 h-4 w-4" />Add team</Button>
          {free.length > 0 && teams.length > 0 && <p className="px-1 text-xs text-muted-foreground">Not on a team: {free.map(p => p.name).join(', ')}</p>}
        </div>
      </Section>

      {event.players.length > 0 && (
        <Section title="Handicaps (frozen)" action={<button onClick={() => confirm('Pull every player’s current index from the roster?') && save({ refreezeHandicaps: true })} className="flex items-center gap-1 text-sm font-semibold text-primary"><RefreshCw className="h-3.5 w-3.5" />From roster</button>}>
          <Card className="overflow-hidden">
            <table className="w-full text-sm tabular">
              <thead><tr className="border-b text-[11px] uppercase tracking-wider text-muted-foreground"><th className="py-2 pl-4 text-left font-semibold">Player</th><th className="font-semibold">Index</th><th className="font-semibold">Course</th><th className="pr-4 font-semibold">Plays</th></tr></thead>
              <tbody>
                {event.players.map(p => (
                  <tr key={p.playerId} className="border-b last:border-0">
                    <td className="py-1.5 pl-4">{p.name}</td><td className="text-center">{p.handicapIndex ?? '–'}</td><td className="text-center">{p.courseHandicap}</td>
                    <td className="pr-4 text-center"><Input aria-label={`${p.name} plays off`} inputMode="numeric" className="mx-auto h-9 w-14 text-center" defaultValue={p.playingHandicap} key={p.playingHandicap}
                      onBlur={e => Number(e.target.value) !== p.playingHandicap && save({ handicaps: { [p.playerId]: Number(e.target.value) } })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <p className="px-1 text-xs text-muted-foreground">Course handicap = index × slope ÷ 113 + (rating − par). Plays off = course × {event.allowance}%. Changing teams or the course recalculates from the frozen index.</p>
        </Section>
      )}

      <button className="w-full text-center text-sm font-semibold text-destructive" onClick={async () => { if (confirm(`Delete ${event.name}? Scores go with it.`)) { await api.deleteEvent(id); router.push('/commish') } }}>Delete event</button>
    </>
  )
}
