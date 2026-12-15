export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { deleteEvent, getEvent, getSeason, updateEvent } from '@/lib/store'
import { isCommish, newCode, publicEvent } from '@/lib/auth'
import { normalizeCourseHoles } from '@/lib/handicap'
import { freezeHandicaps } from '@/lib/best-ball'
import { denied, fail, notFound } from '@/lib/api'
import type { EventCourse, EventTeam, GolfEvent } from '@/lib/types'

type P = { params: { id: string } }

export async function GET(req: Request, { params }: P) {
  try {
    const event = await getEvent(params.id)
    if (!event) return notFound()
    return NextResponse.json({ event: isCommish(req) ? event : publicEvent(event) })
  } catch (e) { return fail(e) }
}

function cleanCourse(c: unknown): EventCourse | null | undefined {
  if (c === null) return null
  if (!c || typeof c !== 'object') return undefined
  const x = c as EventCourse
  const holes = normalizeCourseHoles(x.holes)
  if (!holes) return undefined
  return {
    ghinCourseId: Number(x.ghinCourseId) || null,
    name: String(x.name || 'Course').slice(0, 80), tee: String(x.tee || '').slice(0, 40),
    rating: Number(x.rating) || holes.reduce((a, h) => a + h.par, 0), slope: Number(x.slope) || 113,
    par: holes.reduce((a, h) => a + h.par, 0), holes,
  }
}

// Commissioner edits. Saving teams, course or allowance re-freezes handicaps from the roster
// unless the event is final; `refreezeHandicaps: true` forces it.
export async function PUT(req: Request, { params }: P) {
  if (!isCommish(req)) return denied()
  try {
    const body = await req.json()
    const season = await getSeason()
    const event = await updateEvent(params.id, cur => {
      const next: GolfEvent = { ...cur }
      if (typeof body.name === 'string' && body.name.trim()) next.name = body.name.trim().slice(0, 60)
      if (typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)) next.date = body.date
      const course = cleanCourse(body.course)
      if (course !== undefined) next.course = course
      if (Number.isFinite(body.allowance) && body.allowance >= 0 && body.allowance <= 100) next.allowance = Number(body.allowance)
      if ([1, 2, 3, 4].includes(body.bestBalls)) next.bestBalls = body.bestBalls
      if (['setup', 'live', 'final'].includes(body.status)) next.status = body.status
      if (Array.isArray(body.teams)) {
        const known = new Set(season.players.map(p => p.id))
        const used = new Set<string>()
        next.teams = (body.teams as EventTeam[]).map((t, i) => {
          const ids = (Array.isArray(t.playerIds) ? t.playerIds : []).filter(id => known.has(id) && !used.has(id))
          ids.forEach(id => used.add(id))
          const old = cur.teams.find(o => o.id === t.id)
          return { id: String(t.id || `t${i + 1}`), name: String(t.name || `Team ${i + 1}`).slice(0, 40), playerIds: ids, code: /^\d{4}$/.test(t.code) ? t.code : old?.code ?? newCode() }
        })
      }
      const touched = body.course !== undefined || body.teams !== undefined || body.allowance !== undefined
      if ((touched && cur.status !== 'final') || body.refreezeHandicaps === true) {
        // Indexes stay as first frozen; refreezeHandicaps pulls everyone's latest from the roster.
        next.players = freezeHandicaps(next, season, body.refreezeHandicaps === true ? [] : cur.players)
      }
      if (body.handicaps && typeof body.handicaps === 'object') {
        // Manual override of a frozen course handicap: { playerId: playingHandicap }
        next.players = next.players.map(p => {
          const v = Number(body.handicaps[p.playerId])
          return Number.isInteger(v) && v >= -10 && v <= 60 ? { ...p, playingHandicap: v } : p
        })
      }
      return next
    })
    if (!event) return notFound()
    return NextResponse.json({ event })
  } catch (e) { return fail(e) }
}

export async function DELETE(req: Request, { params }: P) {
  if (!isCommish(req)) return denied()
  try { await deleteEvent(params.id); return NextResponse.json({ ok: true }) } catch (e) { return fail(e) }
}
