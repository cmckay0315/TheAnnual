'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronRight, RefreshCw, Trash2 } from 'lucide-react'
import { Header, Section, Spinner, StatusBadge } from '@/components/shell'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PinGate } from '@/components/commish/pin-gate'
import { GhinSearch } from '@/components/commish/ghin-search'
import { api, formatDate, setPin } from '@/lib/client'
import { newId } from '@/lib/ids'
import type { GolfEvent, Player, Season } from '@/lib/types'

export default function Commish() {
  return (
    <main className="pb-10">
      <Header back="/" sub="Commissioner" title="Run the season" />
      <div className="mx-auto max-w-lg space-y-6 px-4 pt-5"><PinGate><Admin /></PinGate></div>
    </main>
  )
}

function Admin() {
  const router = useRouter()
  const [season, setSeason] = useState<Season | null>(null)
  const [events, setEvents] = useState<GolfEvent[]>([])
  const [msg, setMsg] = useState('')
  const [name, setName] = useState('')
  const [hcp, setHcp] = useState('')
  const [evName, setEvName] = useState('')
  const [evDate, setEvDate] = useState(new Date().toISOString().slice(0, 10))
  useEffect(() => { api.season().then(r => { setSeason(r.season); setEvents(r.events) }, e => setMsg(e.message)) }, [])
  if (!season) return msg ? <p className="text-sm text-destructive">{msg}</p> : <Spinner />

  const save = async (patch: Partial<Season>) => {
    setMsg('')
    try { setSeason((await api.saveSeason(patch)).season); setMsg('Saved.') } catch (e) { setMsg((e as Error).message) }
  }
  const addPlayer = (p: Omit<Player, 'id'>) => save({ players: [...season.players, { id: newId(), ...p }] })
  const refresh = async () => {
    const withGhin = season.players.filter(p => p.ghinNumber)
    if (!withGhin.length) return setMsg('No players have a GHIN number.')
    const found: Record<string, number | null> = {}
    for (let i = 0; i < withGhin.length; i += 10) {
      const res = await fetch(`/api/ghin/golfers?ghin=${withGhin.slice(i, i + 10).map(p => p.ghinNumber).join(',')}`)
      const body = await res.json().catch(() => ({}))
      if (!res.ok) return setMsg(body.error ?? 'GHIN lookup failed')
      for (const g of body.golfers) found[String(g.ghinNumber)] = g.handicapIndex
    }
    await save({ players: season.players.map(p => p.ghinNumber && p.ghinNumber in found ? { ...p, handicapIndex: found[p.ghinNumber] } : p) })
    setMsg('Indexes updated from GHIN. Events already set up keep their frozen handicaps.')
  }
  const createEvent = async () => {
    const { event } = await api.createEvent({ name: evName || 'New event', date: evDate })
    router.push(`/commish/events/${event.id}`)
  }

  return (
    <>
      {msg && <p className="rounded-xl bg-gold-soft px-3 py-2 text-sm" role="status">{msg}</p>}
      <Section title="Events">
        <div className="space-y-2">
          {events.map(e => (
            <Link key={e.id} href={`/commish/events/${e.id}`}>
              <Card className="mb-2 flex items-center gap-3 px-4 py-3 active:bg-secondary">
                <div className="min-w-0 flex-1"><p className="truncate font-semibold">{e.name}</p><p className="text-sm text-muted-foreground">{formatDate(e.date)} · {e.teams.length} teams</p></div>
                <StatusBadge status={e.status} /><ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Card>
            </Link>
          ))}
          <Card className="space-y-2 p-4">
            <div className="grid grid-cols-[1fr_150px] gap-2">
              <Input aria-label="Event name" placeholder="Event name" value={evName} onChange={e => setEvName(e.target.value)} />
              <Input aria-label="Event date" type="date" value={evDate} onChange={e => setEvDate(e.target.value)} />
            </div>
            <Button className="w-full" onClick={createEvent}>Add event</Button>
          </Card>
        </div>
      </Section>

      <Section title={`Players (${season.players.length})`} action={<button onClick={refresh} className="flex items-center gap-1 text-sm font-semibold text-primary"><RefreshCw className="h-3.5 w-3.5" />GHIN indexes</button>}>
        <Card className="divide-y">
          {season.players.map(p => (
            <div key={p.id} className="flex items-center gap-2 px-4 py-2">
              <div className="min-w-0 flex-1"><p className="truncate font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.ghinNumber ? `GHIN #${p.ghinNumber}` : 'No GHIN'}</p></div>
              <Input aria-label={`${p.name} index`} inputMode="decimal" className="h-10 w-20 text-center" defaultValue={p.handicapIndex ?? ''}
                onBlur={e => { const v = e.target.value.trim() === '' ? null : Number(e.target.value); if (v !== p.handicapIndex && (v === null || Number.isFinite(v))) save({ players: season.players.map(x => x.id === p.id ? { ...x, handicapIndex: v } : x) }) }} />
              <button aria-label={`Remove ${p.name}`} className="grid h-10 w-10 place-items-center text-muted-foreground" onClick={() => confirm(`Remove ${p.name}?`) && save({ players: season.players.filter(x => x.id !== p.id) })}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          <div className="space-y-3 p-4">
            <GhinSearch onPick={g => addPlayer({ name: `${g.firstName} ${g.lastName}`, ghinNumber: g.ghinNumber, handicapIndex: g.handicapIndex })} />
            <p className="text-center text-xs text-muted-foreground">or add by hand</p>
            <div className="grid grid-cols-[1fr_80px] gap-2">
              <Input aria-label="Player name" placeholder="Name" value={name} onChange={e => setName(e.target.value)} />
              <Input aria-label="Handicap index" inputMode="decimal" placeholder="Index" value={hcp} onChange={e => setHcp(e.target.value)} />
            </div>
            <Button variant="outline" className="w-full" disabled={!name.trim()} onClick={() => { addPlayer({ name: name.trim(), handicapIndex: hcp.trim() === '' || !Number.isFinite(Number(hcp)) ? null : Number(hcp) }); setName(''); setHcp('') }}>Add player</Button>
          </div>
        </Card>
      </Section>

      <Section title="Season">
        <Card className="space-y-3 p-4">
          <label className="block text-sm font-medium">Name<Input className="mt-1" defaultValue={season.name} onBlur={e => e.target.value !== season.name && save({ name: e.target.value })} /></label>
          <label className="block text-sm font-medium">Points by place (1st, 2nd, …)<Input aria-label="Points table" className="mt-1" defaultValue={season.pointsTable.join(', ')} onBlur={e => save({ pointsTable: e.target.value.split(/[,\s]+/).filter(Boolean).map(Number) })} /></label>
          <label className="block text-sm font-medium">Count best N events (blank = all)<Input aria-label="Best of" className="mt-1" inputMode="numeric" defaultValue={season.bestOf ?? ''} onBlur={e => save({ bestOf: e.target.value.trim() ? Number(e.target.value) : null })} /></label>
          <p className="text-xs text-muted-foreground">Tied teams split the points for the places they cover. Each player on a team gets the team&rsquo;s points.</p>
        </Card>
      </Section>
      <button className="w-full text-center text-sm text-muted-foreground underline" onClick={() => { setPin(null); location.reload() }}>Sign out</button>
    </>
  )
}
