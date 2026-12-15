export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getEvent, updateEvent } from '@/lib/store'
import { canScoreTeam, isCommish, publicEvent } from '@/lib/auth'
import { denied, fail, notFound } from '@/lib/api'

// Saves one hole for one team: { teamId, hole, scores: { playerId: gross | null } }.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const body = await req.json()
    const hole = Number(body.hole)
    if (!Number.isInteger(hole) || hole < 1 || hole > 18) return NextResponse.json({ error: 'Bad hole' }, { status: 400 })
    const cur = await getEvent(params.id)
    if (!cur) return notFound()
    if (!canScoreTeam(req, cur, String(body.teamId))) return denied()
    const commish = isCommish(req)
    if (cur.status === 'final' && !commish) return NextResponse.json({ error: 'This event is final. Ask the commissioner to fix scores.' }, { status: 409 })
    const team = cur.teams.find(t => t.id === body.teamId)!
    const event = await updateEvent(params.id, e => {
      const scores = { ...e.scores }
      let wrote = false
      for (const pid of team.playerIds) {
        if (!(pid in (body.scores ?? {}))) continue
        const raw = body.scores[pid]
        const v = raw == null || raw === '' ? null : Number(raw)
        if (v !== null && !(Number.isInteger(v) && v >= 1 && v <= 15)) continue
        const row = [...(scores[pid] ?? Array(18).fill(null))]
        row[hole - 1] = v
        scores[pid] = row
        wrote = true
      }
      return { ...e, scores, status: e.status === 'setup' && wrote ? 'live' : e.status }
    })
    if (!event) return notFound()
    return NextResponse.json({ event: commish ? event : publicEvent(event) })
  } catch (e) { return fail(e) }
}
