'use client'

import { useCallback, useEffect, useState } from 'react'
import { CloudOff, Pencil } from 'lucide-react'
import { Header, Section, Spinner, StatusBadge } from '@/components/shell'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TeamCard } from '@/components/team-card'
import { ScoreSheet } from '@/components/score-sheet'
import { api, formatDate, getTeamAccess, setTeamAccess } from '@/lib/client'
import { cacheEvent, cachedEvent, flushPending, queueHole, readPending, withPending } from '@/lib/pending-holes'
import { formatToPar, leaderboard } from '@/lib/best-ball'
import { cn } from '@/lib/utils'
import type { GolfEvent } from '@/lib/types'

export default function EventPage({ params }: { params: { id: string } }) {
  const id = params.id
  const [event, setEvent] = useState<GolfEvent | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'board' | 'score'>('board')
  const [open, setOpen] = useState<string | null>(null)
  const [mine, setMine] = useState<{ teamId: string; code: string } | null>(null)
  const [waiting, setWaiting] = useState(0)

  const show = useCallback((e: GolfEvent) => { cacheEvent(e); setEvent(withPending(e)); setWaiting(readPending(e.id).length) }, [])
  const load = useCallback(() => api.event(id).then(r => show(r.event), e => { const c = cachedEvent(id); if (c) show(c); else setError(e.message) }), [id, show])

  useEffect(() => {
    const c = cachedEvent(id)
    if (c) setEvent(withPending(c))
    const access = getTeamAccess(id)
    setMine(access)
    if (access) setTab('score')
    load()
    flushPending(id).then(r => { if (r.event) show(r.event); setWaiting(r.left) })
    // Live board: refresh every 30s and when the phone comes back online.
    const t = setInterval(() => { if (document.visibilityState === 'visible') load() }, 30_000)
    const online = () => flushPending(id).then(r => { if (r.event) show(r.event); setWaiting(r.left) })
    window.addEventListener('online', online)
    return () => { clearInterval(t); window.removeEventListener('online', online) }
  }, [id, load, show])

  if (!event) return <main><Header back="/" title="Event" />{error ? <p className="p-6 text-center text-sm text-destructive">{error}</p> : <Spinner />}</main>
  const board = leaderboard(event)
  return (
    <main className="pb-10">
      <Header back="/" sub={`${formatDate(event.date)}${event.course ? ` · ${event.course.name}` : ''}`} title={event.name} right={<StatusBadge status={event.status} />} />
      <div className="mx-auto max-w-lg px-4 pt-4">
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1" role="tablist">
          {(['board', 'score'] as const).map(t => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={cn('h-10 rounded-lg text-sm font-semibold', tab === t ? 'bg-card shadow-sm' : 'text-muted-foreground')}>
              {t === 'board' ? 'Leaderboard' : 'Our card'}
            </button>
          ))}
        </div>
        {waiting > 0 && <p className="mb-3 flex items-center gap-2 rounded-xl bg-gold-soft px-3 py-2 text-sm"><CloudOff className="h-4 w-4 text-gold" />{waiting} hole{waiting > 1 ? 's' : ''} saved on this phone, sending when there&rsquo;s signal.</p>}
        {tab === 'board' ? (
          <Section title={`Best ${event.bestBalls === 1 ? 'ball' : `${event.bestBalls} balls`} · ${event.allowance}% net`}>
            {event.teams.length === 0 && <Card className="p-5 text-sm text-muted-foreground">Teams aren&rsquo;t set yet.</Card>}
            <div className="space-y-2" aria-label="Leaderboard">
              {board.map(l => (
                <Card key={l.team.id} className="overflow-hidden">
                  <button className="flex w-full items-center gap-3 px-4 py-3 text-left" onClick={() => setOpen(open === l.team.id ? null : l.team.id)} aria-expanded={open === l.team.id}>
                    <span className="w-8 text-sm font-semibold text-muted-foreground tabular">{l.thru ? `${l.tied ? 'T' : ''}${l.position}` : '–'}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{l.team.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{l.team.playerIds.map(pid => event.players.find(p => p.playerId === pid)?.name.split(' ').slice(-1)[0]).join(' · ')}</span>
                    </span>
                    <span className="text-right">
                      <span className={cn('block font-display text-[22px] leading-none tabular', l.toPar < 0 && 'text-[#b3261e]')}>{l.thru ? formatToPar(l.toPar) : '–'}</span>
                      <span className="block text-[11px] text-muted-foreground">{l.thru === 18 ? 'F' : l.thru ? `thru ${l.thru}` : ''}</span>
                    </span>
                  </button>
                  {open === l.team.id && <div className="border-t bg-background/40 p-2"><TeamCard event={event} team={l.team} /></div>}
                </Card>
              ))}
            </div>
          </Section>
        ) : (
          <ScoreTab event={event} mine={mine} setMine={a => { setTeamAccess(id, a); setMine(a) }} onSaved={show} setWaiting={setWaiting} />
        )}
      </div>
    </main>
  )
}

function ScoreTab({ event, mine, setMine, onSaved, setWaiting }: {
  event: GolfEvent; mine: { teamId: string; code: string } | null; setMine: (a: { teamId: string; code: string } | null) => void
  onSaved: (e: GolfEvent) => void; setWaiting: (n: number) => void
}) {
  const [teamId, setTeamId] = useState('')
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [hole, setHole] = useState(1)
  const [sheet, setSheet] = useState(false)
  const team = event.teams.find(t => t.id === mine?.teamId)

  if (!mine || !team) {
    const join = async () => {
      setErr('')
      // Check the code by saving nothing: a POST with no scores is accepted only with the right code.
      const res = await fetch(`/api/events/${event.id}/scores`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-team-code': code }, body: JSON.stringify({ teamId, hole: 1, scores: {} }) })
      if (res.status === 403) return setErr('That code doesn’t match. The commissioner has it.')
      setMine({ teamId, code })
    }
    return (
      <Section title="Score your group">
        <Card className="space-y-3 p-4">
          <div className="grid gap-2">
            {event.teams.map(t => (
              <button key={t.id} onClick={() => setTeamId(t.id)} className={cn('rounded-xl border px-3 py-2.5 text-left', teamId === t.id ? 'border-primary bg-primary/5' : 'bg-background/40')}>
                <span className="font-semibold">{t.name}</span>
                <span className="block text-xs text-muted-foreground">{t.playerIds.map(pid => event.players.find(p => p.playerId === pid)?.name).join(', ')}</span>
              </button>
            ))}
          </div>
          {teamId && <>
            <Input aria-label="Team code" inputMode="numeric" maxLength={4} placeholder="4-digit team code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
            {err && <p className="text-sm text-destructive">{err}</p>}
            <Button className="w-full" disabled={code.length !== 4} onClick={join}>Start scoring</Button>
          </>}
        </Card>
      </Section>
    )
  }

  const firstOpen = Array.from({ length: 18 }, (_, i) => i + 1).find(h => team.playerIds.some(pid => event.scores[pid]?.[h - 1] == null)) ?? 18
  const openHole = (h: number) => { setHole(h); setSheet(true) }
  const save = (h: number, scores: Record<string, number | null>) => {
    queueHole(event.id, { teamId: team.id, hole: h, scores })
    // Show it straight away and move on; the send happens in the background.
    const next = withPending(event)
    onSaved(next)
    if (Object.values(scores).every(v => v != null) && h < 18) setHole(h + 1); else setSheet(false)
    flushPending(event.id).then(r => { if (r.event) onSaved(r.event); setWaiting(r.left) })
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <p className="font-semibold">{team.name}</p>
        <button className="text-sm text-muted-foreground underline" onClick={() => setMine(null)}>Not your team?</button>
      </div>
      {event.status === 'final' && <p className="rounded-xl bg-secondary p-3 text-sm">This event is final. Scores are locked.</p>}
      <TeamCard event={event} team={team} onHole={event.status === 'final' ? undefined : openHole} />
      {event.status !== 'final' && <Button className="w-full" size="lg" onClick={() => openHole(firstOpen)}><Pencil className="mr-2 h-4 w-4" />Score hole {firstOpen}</Button>}
      <ScoreSheet event={event} team={team} hole={hole} setHole={setHole} open={sheet} onClose={() => setSheet(false)} onSave={save} />
    </div>
  )
}
