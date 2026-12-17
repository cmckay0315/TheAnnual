'use client'

import { useCallback, useEffect, useState } from 'react'
import { CloudOff } from 'lucide-react'
import { Header, Section, Spinner } from '@/components/shell'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MatchCard } from '@/components/match-card'
import { ScoreSheet } from '@/components/score-sheet'
import { PeekBar } from '@/components/peek-bar'
import { holePar, holeSI } from '@/lib/match-play'
import { api, authHeaders, formatDate, getPin, getTeamAccess, setTeamAccess } from '@/lib/client'
import { cacheSeason, cachedSeason, flushPending, queueHole, readPending, withPending } from '@/lib/pending-holes'
import { resolveBracket, teamLabel } from '@/lib/bracket'
import { cn } from '@/lib/utils'
import type { Match, Season, Team } from '@/lib/types'

type Data = { season: Season; matches: Match[] }

export default function MatchPage({ params }: { params: { id: string } }) {
  const id = params.id
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [waiting, setWaiting] = useState(0)
  const [access, setAccess] = useState<{ teamId: string; code: string } | null>(null)
  const [commish, setCommish] = useState(false)
  const [hole, setHole] = useState(1)
  const [sheet, setSheet] = useState(false)

  const putMatch = useCallback((m: Match) => setData(d => d && { ...d, matches: [...d.matches.filter(x => x.id !== m.id), m] }), [])
  const load = useCallback(() => api.season().then(d => { cacheSeason(d); setData(d) }, e => { if (!cachedSeason()) setError(e.message) }), [])
  const flush = useCallback(() => flushPending(id).then(r => { if (r.match) putMatch(r.match); setWaiting(r.left) }), [id, putMatch])

  useEffect(() => {
    const c = cachedSeason<Data>()
    if (c) setData(c)
    setAccess(getTeamAccess())
    setCommish(!!getPin())
    setWaiting(readPending(id).length)
    load().then(flush)
    const t = setInterval(() => { if (document.visibilityState === 'visible' && !readPending(id).length) load() }, 30_000)
    window.addEventListener('online', flush)
    return () => { clearInterval(t); window.removeEventListener('online', flush) }
  }, [id, load, flush])

  if (!data) return <main><Header back="/" title="Match" />{error ? <p className="p-6 text-center text-sm text-destructive">{error}</p> : <Spinner />}</main>
  const view = resolveBracket(data.season, data.matches).find(v => v.slot.id === id)
  if (!view) return <main><Header back="/" title="Match" /><p className="p-6 text-center text-sm">No such match.</p></main>
  const match = withPending(view.match)
  const ready = view.teams[0] && view.teams[1]
  const teams = view.teams as [Team, Team]
  const st = ready ? resolveBracket(data.season, [...data.matches.filter(m => m.id !== id), match]).find(v => v.slot.id === id)!.state! : null
  const canScore = ready && (commish || teams.some(t => t.id === access?.teamId))
  const locked = !!st?.decided && !commish

  const save = (h: number, scores: Record<string, number | null>) => {
    queueHole(id, { hole: h, scores })
    setData(d => d && { ...d }) // redraw with the queued hole
    setWaiting(readPending(id).length)
    if (Object.values(scores).every(v => v != null) && h < 18) setHole(h + 1); else setSheet(false)
    flush()
  }
  const firstOpen = Array.from({ length: 18 }, (_, i) => i + 1).find(h => ready && teams.flatMap(t => t.playerIds).some(pid => match.scores[pid]?.[h - 1] == null)) ?? 18
  const leader = st && st.lead !== 0 ? (st.lead > 0 ? 0 : 1) : null

  return (
    <main className={canScore && !locked ? 'pb-28' : 'pb-10'}>
      <Header small back="/" sub={`${view.slot.round} · ${view.slot.label}`} title={ready ? `${teamLabel(teams[0], data.season)} v ${teamLabel(teams[1], data.season)}` : view.slot.label} />
      <div className="mx-auto max-w-lg space-y-3 px-4 pt-3">
        <p className="px-1 text-center text-[12px] text-muted-foreground">{formatDate(match.date)}{match.venue ? ` · ${match.venue}` : ''}{match.course ? ` · ${match.course.tee} tees` : ''}</p>
        {!ready && <Card className="p-5 text-sm text-muted-foreground">Waiting on earlier matches: {view.teams.map(t => teamLabel(t, data.season)).join(' v ')}.</Card>}
        {!view.needed && <Card className="p-5 text-sm text-muted-foreground">Only played if the losers-bracket team wins the first final.</Card>}
        {ready && st && (
          <Card className="px-4 py-2 text-center" aria-label="Match status">
            <p className={cn('font-display text-[18px] leading-tight', st.thru === 0 && !st.decided ? 'text-muted-foreground' : leader === 0 ? 'text-[#2563eb]' : leader === 1 ? 'text-[#ea580c]' : '')}>
              {st.decided && st.winner != null ? `${teamLabel(teams[st.winner], data.season)} win` : st.thru === 0 ? 'Not started' : leader == null ? 'All square' : `${teamLabel(teams[leader], data.season)}`}
            </p>
            <p className="text-[12px] font-semibold text-muted-foreground">{st.decided ? st.result : st.thru > 0 ? (leader == null ? `thru ${st.thru}` : `${Math.abs(st.lead)} up thru ${st.thru}`) : ''}</p>
            {st.needsPlayoff && <p className="mt-1 text-sm text-destructive">All square after 18. Play it off; the commissioner records the winner.</p>}
          </Card>
        )}
        {waiting > 0 && <p className="flex items-center gap-2 rounded-xl bg-gold-soft px-3 py-2 text-sm"><CloudOff className="h-4 w-4 text-gold" />{waiting} hole{waiting > 1 ? 's' : ''} saved on this phone, sending when there&rsquo;s signal.</p>}
        {ready && <MatchCard match={match} teams={teams} season={data.season} onHole={canScore && !locked ? h => { setHole(h); setSheet(true) } : undefined} />}
        {ready && !match.course && <p className="px-1 text-xs text-muted-foreground">The course isn&rsquo;t set yet, so pars and strokes are placeholders.</p>}
        {ready && view.needed && !canScore && <JoinTeam teams={teams} matchId={id} onJoin={a => { setTeamAccess(a); setAccess(a) }} />}
        {canScore && locked && <p className="rounded-xl bg-secondary p-3 text-sm">Match decided. Scores are locked; the commissioner can fix them.</p>}
        {canScore && !locked && !sheet && <PeekBar hole={firstOpen} par={holePar(match, firstOpen)} si={holeSI(match, firstOpen)} onOpen={() => { setHole(firstOpen); setSheet(true) }} />}
        {ready && canScore && <ScoreSheet event={match} team={{ playerIds: teams.flatMap(t => t.playerIds) }} roster={data.season.players} hole={hole} setHole={setHole} open={sheet} onClose={() => setSheet(false)} onSave={save} />}
      </div>
    </main>
  )
}

function JoinTeam({ teams, matchId, onJoin }: { teams: Team[]; matchId: string; onJoin: (a: { teamId: string; code: string }) => void }) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const join = async () => {
    setErr('')
    // A save with no scores is accepted only with the code of a team in this match.
    const res = await fetch(`/api/matches/${matchId}/scores`, { method: 'POST', headers: { ...authHeaders(), 'x-team-code': code }, body: JSON.stringify({ hole: 1, scores: {} }) })
    if (!res.ok) return setErr(res.status === 403 ? 'That code isn’t for either team in this match.' : 'Couldn’t check the code. Try again with signal.')
    onJoin({ teamId: await whichTeam(code, teams), code })
  }
  return (
    <Section title="Score this match">
      <Card className="space-y-3 p-4">
        <p className="text-sm text-muted-foreground">Either team&rsquo;s 4-digit code lets this phone score all four players.</p>
        <Input aria-label="Team code" inputMode="numeric" maxLength={4} placeholder="Team code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
        {err && <p className="text-sm text-destructive">{err}</p>}
        <Button className="w-full" disabled={code.length !== 4} onClick={join}>Start scoring</Button>
      </Card>
    </Section>
  )
}

// Codes aren't sent to viewers, so ask the server which team a code belongs to.
async function whichTeam(code: string, teams: Team[]): Promise<string> {
  const res = await fetch('/api/team', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-team-code': code } })
  const body = await res.json().catch(() => ({}))
  return body.teamId ?? teams[0].id
}
