export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getMatch, getSeason, listMatches, updateMatch } from '@/lib/store'
import { isCommish } from '@/lib/auth'
import { normalizeCourseHoles } from '@/lib/handicap'
import { SLOTS, resolveBracket } from '@/lib/bracket'
import { freezeMatchPlayers } from '@/lib/match-play'
import { denied, fail, notFound } from '@/lib/api'
import type { EventCourse, Team } from '@/lib/types'

type P = { params: { id: string } }
const known = (id: string) => SLOTS.some(s => s.id === id)

export async function GET(_req: Request, { params }: P) {
  if (!known(params.id)) return notFound()
  try { return NextResponse.json({ match: await getMatch(params.id) }) } catch (e) { return fail(e) }
}

function cleanCourse(c: unknown): EventCourse | null | undefined {
  if (c === null) return null
  if (!c || typeof c !== 'object') return undefined
  const x = c as EventCourse
  const holes = normalizeCourseHoles(x.holes)
  if (!holes) return undefined
  const par = holes.reduce((a, h) => a + h.par, 0)
  return { ghinCourseId: Number(x.ghinCourseId) || null, name: String(x.name || 'Course').slice(0, 80), tee: String(x.tee || '').slice(0, 40), rating: Number(x.rating) || par, slope: Number(x.slope) || 113, par, holes }
}

// Commissioner: date, venue, course, winner override, handicap refresh or override.
export async function PUT(req: Request, { params }: P) {
  if (!known(params.id)) return notFound()
  if (!isCommish(req)) return denied()
  try {
    const body = await req.json()
    const [season, matches] = await Promise.all([getSeason(), listMatches()])
    const view = resolveBracket(season, matches).find(v => v.slot.id === params.id)!
    const teams = view.teams.filter((t): t is Team => !!t)
    const match = await updateMatch(params.id, cur => {
      const next = { ...cur }
      if (body.date === null || (typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date))) next.date = body.date
      if (typeof body.venue === 'string') next.venue = body.venue.trim().slice(0, 80)
      const course = cleanCourse(body.course)
      if (course !== undefined) next.course = course
      if (body.winnerOverride === null || teams.some(t => t.id === body.winnerOverride)) next.winnerOverride = body.winnerOverride
      // Handicaps freeze once both teams and the course are known; "refresh" pulls the roster again.
      if (teams.length === 2 && (course !== undefined || body.refreezeHandicaps === true || !cur.players.length)) {
        next.players = freezeMatchPlayers(teams, season.players, next.course, season.allowance, body.refreezeHandicaps === true ? [] : cur.players, season.maxIndex ?? null)
        next.teamIds = teams.map(t => t.id)
      }
      if (body.strokes && typeof body.strokes === 'object') {
        next.players = next.players.map(p => {
          const v = Number(body.strokes[p.playerId])
          return Number.isInteger(v) && v >= 0 && v <= 54 ? { ...p, strokes: v } : p
        })
      }
      return next
    })
    return NextResponse.json({ match })
  } catch (e) { return fail(e) }
}
