export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getSeason, listMatches, saveSeason } from '@/lib/store'
import { isCommish, newCode, publicSeason } from '@/lib/auth'
import { denied, fail } from '@/lib/api'
import type { EventCourse, Season, SeasonEvent, Team } from '@/lib/types'
import { SLOTS } from '@/lib/bracket'

export async function GET(req: Request) {
  try {
    const [season, matches] = await Promise.all([getSeason(), listMatches()])
    return NextResponse.json({ season: isCommish(req) ? season : publicSeason(season), matches })
  } catch (e) { return fail(e) }
}

// Commissioner: season name, allowance, roster and the eight teams.
export async function PUT(req: Request) {
  if (!isCommish(req)) return denied()
  try {
    const body = (await req.json()) as Partial<Season>
    const cur = await getSeason()
    const players = Array.isArray(body.players)
      ? body.players.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim()).map(p => ({
          id: p.id, name: p.name.trim().slice(0, 40), ghinNumber: p.ghinNumber ? String(p.ghinNumber) : null,
          handicapIndex: p.handicapIndex == null || !Number.isFinite(Number(p.handicapIndex)) ? null : Number(p.handicapIndex),
        }))
      : cur.players
    let teams = cur.teams
    if (Array.isArray(body.teams)) {
      const known = new Set(players.map(p => p.id))
      const used = new Set<string>()
      const codes: string[] = []
      teams = (body.teams as Team[]).slice(0, 8).map((t, i) => {
        const ids = (Array.isArray(t.playerIds) ? t.playerIds : []).filter(id => known.has(id) && !used.has(id)).slice(0, 2)
        ids.forEach(id => used.add(id))
        const old = cur.teams.find(o => o.id === t.id)
        const code = /^\d{4}$/.test(t.code) && !codes.includes(t.code) ? t.code : old?.code && !codes.includes(old.code) ? old.code : newCode(codes)
        codes.push(code)
        return { id: String(t.id || `t${i + 1}`), name: String(t.name ?? '').slice(0, 40), playerIds: ids, code, seed: Number.isInteger(t.seed) && t.seed >= 1 && t.seed <= 8 ? t.seed : i + 1 }
      })
    }
    const next: Season = {
      ...cur,
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 60) : cur.name,
      year: Number.isInteger(body.year) ? Number(body.year) : cur.year,
      allowance: Number.isFinite(body.allowance) && body.allowance! >= 0 && body.allowance! <= 100 ? Number(body.allowance) : cur.allowance,
      players, teams,
      maxIndex: 'maxIndex' in body
        ? (body.maxIndex == null || !Number.isFinite(Number(body.maxIndex)) ? null : Math.min(54, Math.max(0, Number(body.maxIndex))))
        : cur.maxIndex ?? null,
      events: Array.isArray(body.events) ? body.events.slice(0, 12).map(cleanEvent) : cur.events ?? [],
    }
    await saveSeason(next)
    return NextResponse.json({ season: next })
  } catch (e) { return fail(e) }
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

function cleanCourse(c: EventCourse | null | undefined): EventCourse | null {
  if (!c || typeof c !== 'object' || !Array.isArray(c.holes) || c.holes.length !== 18) return null
  return {
    ghinCourseId: Number.isFinite(c.ghinCourseId) ? Number(c.ghinCourseId) : null,
    name: str(c.name, 80), tee: str(c.tee, 40), rating: Number(c.rating) || 72, slope: Number(c.slope) || 113,
    par: Number(c.par) || 72, yards: Number.isFinite(c.yards) ? Number(c.yards) : null,
    holes: c.holes.map((h, i) => ({ number: i + 1, par: Number(h.par) || 4, strokeIndex: Number(h.strokeIndex) || i + 1 })),
  }
}

function cleanEvent(e: SeasonEvent, i: number): SeasonEvent {
  const ids = new Set(SLOTS.map(s => s.id))
  return {
    id: str(e?.id, 40) || `e${i + 1}`, name: str(e?.name, 60) || 'Event', when: str(e?.when, 60), venue: str(e?.venue, 100),
    course: cleanCourse(e?.course), about: str(e?.about, 3000),
    slots: Array.isArray(e?.slots) ? e.slots.filter(s => ids.has(s)) : [],
  }
}
