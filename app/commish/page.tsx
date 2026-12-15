'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, RefreshCw, Shuffle, Trash2, X } from 'lucide-react'
import { Header, Section, Spinner } from '@/components/shell'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PinGate } from '@/components/commish/pin-gate'
import { GhinSearch } from '@/components/commish/ghin-search'
import { EventEditor } from '@/components/commish/event-editor'
import { seasonEvents, showIndex } from '@/lib/events'
import { api, authHeaders, formatDate, setPin } from '@/lib/client'
import { resolveBracket, teamLabel } from '@/lib/bracket'
import { newId } from '@/lib/ids'
import type { Match, Player, Season, Team } from '@/lib/types'

async function demo(action: 'load' | 'clear') {
  const res = await fetch('/api/demo', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ action }) })
  if (!res.ok) alert((await res.json().catch(() => ({}))).error ?? 'Failed')
}

export default function Commish() {
  return (
    <main className="pb-10">
      <Header back="/" sub="Commissioner" title="Run the season" />
      <div className="mx-auto max-w-lg space-y-6 px-4 pt-5"><PinGate><Admin /></PinGate></div>
    </main>
  )
}

function Admin() {
  const [season, setSeason] = useState<Season | null>(null)
  const [matches, setMatches] = useState<Match[]>([])
  const [msg, setMsg] = useState('')
  const [name, setName] = useState('')
  const [hcp, setHcp] = useState('')
  useEffect(() => { api.season().then(r => { setSeason(r.season); setMatches(r.matches) }, e => setMsg(e.message)) }, [])
  if (!season) return msg ? <p className="text-sm text-destructive">{msg}</p> : <Spinner />

  const save = async (patch: Partial<Season>, note = 'Saved.') => {
    setMsg('')
    try { setSeason((await api.saveSeason(patch)).season); setMsg(note) } catch (e) { setMsg((e as Error).message) }
  }
  const addPlayer = (p: Omit<Player, 'id'>) => save({ players: [...season.players, { id: newId(), ...p }] }, `Added ${p.name}.`)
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
    await save({ players: season.players.map(p => p.ghinNumber && p.ghinNumber in found ? { ...p, handicapIndex: found[p.ghinNumber] } : p) }, 'Indexes updated from GHIN. Matches already started keep their frozen handicaps.')
  }

  // Always eight team slots; empty ones fill in as players are picked.
  const teams: Team[] = Array.from({ length: 8 }, (_, i) => season.teams.find(t => t.seed === i + 1) ?? { id: `t${i + 1}`, name: '', playerIds: [], code: '', seed: i + 1 })
  const used = new Set(teams.flatMap(t => t.playerIds))
  const free = season.players.filter(p => !used.has(p.id))
  const setTeams = (next: Team[]) => save({ teams: next })
  const draw = () => {
    // Random seeds 1–8 for the teams as they stand.
    if (season.teams.some(t => t.playerIds.length) && !confirm('Redraw the seeds at random?')) return
    const order = teams.map(t => t.seed).sort(() => Math.random() - 0.5)
    setTeams(teams.map((t, i) => ({ ...t, seed: order[i] })))
  }
  const views = season.teams.length === 8 ? resolveBracket(season, matches) : []

  return (
    <>
      {msg && <p className="rounded-xl bg-gold-soft px-3 py-2 text-sm" role="status">{msg}</p>}

      <Section title="Teams (seed · code)" action={<button onClick={draw} className="flex items-center gap-1 text-sm font-semibold text-primary"><Shuffle className="h-3.5 w-3.5" />Random draw</button>}>
        <div className="space-y-2">
          {teams.map(t => (
            <Card key={t.seed} className="space-y-2 p-3">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{t.seed}</span>
                <Input aria-label={`Seed ${t.seed} team name`} className="h-10 flex-1" placeholder="Team name (optional)" defaultValue={t.name} key={t.name}
                  onBlur={e => e.target.value !== t.name && setTeams(teams.map(x => x.seed === t.seed ? { ...x, name: e.target.value } : x))} />
                {t.code && <span className="rounded-lg bg-gold-soft px-2 py-1 font-mono text-sm tabular" aria-label={`Seed ${t.seed} code`}>{t.code}</span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {t.playerIds.map(pid => (
                  <span key={pid} className="flex items-center gap-1 rounded-full border bg-background/60 py-1 pl-3 pr-1 text-sm">
                    {season.players.find(p => p.id === pid)?.name}
                    <button aria-label="Remove from team" className="grid h-6 w-6 place-items-center" onClick={() => setTeams(teams.map(x => x.seed === t.seed ? { ...x, playerIds: x.playerIds.filter(i => i !== pid) } : x))}><X className="h-3 w-3" /></button>
                  </span>
                ))}
                {t.playerIds.length < 2 && free.length > 0 && (
                  <select aria-label={`Add player to seed ${t.seed}`} className="h-8 rounded-full border bg-card px-2 text-sm" value="" onChange={e => e.target.value && setTeams(teams.map(x => x.seed === t.seed ? { ...x, playerIds: [...x.playerIds, e.target.value] } : x))}>
                    <option value="">+ Player</option>
                    {free.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                )}
              </div>
            </Card>
          ))}
          <p className="px-1 text-xs text-muted-foreground">Opening day pairs seeds 1 v 8, 4 v 5, 2 v 7 and 3 v 6. A team scores its matches with its code.</p>
        </div>
      </Section>

      {views.length > 0 && (
        <Section title="Matches">
          <Card className="divide-y">
            {views.map(v => (
              <Link key={v.slot.id} href={`/commish/matches/${v.slot.id}`} className="flex items-center gap-3 px-4 py-2.5 active:bg-secondary">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{v.slot.label}: {v.teams.map(t => teamLabel(t, season)).join(' v ')}</p>
                  <p className="truncate text-xs text-muted-foreground">{v.slot.round} · {formatDate(v.match.date)}{v.match.venue ? ` · ${v.match.venue}` : ''}{v.match.course ? '' : ' · no course yet'}</p>
                </div>
                <span className="text-xs font-semibold text-muted-foreground">{v.state?.decided ? v.state.result : v.state?.thru ? 'Live' : ''}</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            ))}
          </Card>
        </Section>
      )}

      <Section title={`Players (${season.players.length})`} action={<button onClick={refresh} className="flex items-center gap-1 text-sm font-semibold text-primary"><RefreshCw className="h-3.5 w-3.5" />GHIN indexes</button>}>
        <Card className="divide-y">
          {season.players.map(p => (
            <div key={p.id} className="flex items-center gap-2 px-4 py-2">
              <div className="min-w-0 flex-1"><p className="truncate font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.ghinNumber ? `GHIN #${p.ghinNumber}` : 'No GHIN'}</p></div>
              <Input aria-label={`${p.name} index`} inputMode="decimal" className="h-10 w-20 text-center" defaultValue={p.handicapIndex ?? ''}
                onBlur={e => { const v = e.target.value.trim() === '' ? null : Number(e.target.value); if (v !== p.handicapIndex && (v === null || Number.isFinite(v))) save({ players: season.players.map(x => x.id === p.id ? { ...x, handicapIndex: v } : x) }) }} />
              <button aria-label={`Remove ${p.name}`} className="grid h-10 w-10 place-items-center text-muted-foreground" onClick={() => confirm(`Remove ${p.name}?`) && save({ players: season.players.filter(x => x.id !== p.id), teams: teams.map(t => ({ ...t, playerIds: t.playerIds.filter(i => i !== p.id) })) })}><Trash2 className="h-4 w-4" /></button>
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
          <label className="flex items-center justify-between gap-3 text-sm font-medium">Handicap allowance %
            <Input aria-label="Allowance" inputMode="numeric" className="h-10 w-20 text-center" defaultValue={season.allowance} onBlur={e => Number(e.target.value) !== season.allowance && save({ allowance: Number(e.target.value) })} />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm font-medium">Max handicap index
            <Input aria-label="Max index" inputMode="decimal" placeholder="None" className="h-10 w-20 text-center" defaultValue={season.maxIndex ?? ''}
              onBlur={e => { const v = e.target.value.trim() === '' ? null : Number(e.target.value); if (v !== (season.maxIndex ?? null) && (v === null || Number.isFinite(v))) save({ maxIndex: v }, v === null ? 'No max index.' : `Max index ${showIndex(v)}.`) }} />
          </label>
          <p className="text-xs text-muted-foreground">Two-man best ball, net match play. A player above the max index plays off the max. Each course handicap × allowance, then strokes off the low man of the four. Applies to matches whose handicaps haven&rsquo;t been frozen yet.</p>
        </Card>
      </Section>
      <Section title="Events">
        <div className="space-y-3">
          {seasonEvents(season).map((ev, i, all) => (
            <EventEditor key={ev.id} event={ev} onSave={next => save({ events: all.map((x, j) => (j === i ? next : x)) }, `${next.name} saved.`)} />
          ))}
        </div>
      </Section>
      <Section title="Try it out">
        <Card className="space-y-2 p-4">
          <p className="text-xs text-muted-foreground">Fill the app with 16 made-up players, 8 teams, opening day played and two matches under way. Clear everything before loading the real season.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={async () => { if (!confirm('Replace everything with the demo season?')) return; await demo('load'); location.href = '/' }}>Load demo season</Button>
            <Button variant="outline" className="text-destructive" onClick={async () => { if (!confirm('Delete all players, teams and matches?')) return; await demo('clear'); location.reload() }}>Clear everything</Button>
          </div>
        </Card>
      </Section>
      <button className="w-full text-center text-sm text-muted-foreground underline" onClick={() => { setPin(null); location.reload() }}>Sign out</button>
    </>
  )
}
