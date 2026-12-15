export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getSeason, listEvents, saveSeason } from '@/lib/store'
import { isCommish, publicEvent } from '@/lib/auth'
import { denied, fail } from '@/lib/api'
import type { Season } from '@/lib/types'

export async function GET(req: Request) {
  try {
    const [season, events] = await Promise.all([getSeason(), listEvents()])
    const commish = isCommish(req)
    return NextResponse.json({ season, events: commish ? events : events.map(publicEvent) })
  } catch (e) { return fail(e) }
}

// Commissioner: season name, points table, best-of and the roster.
export async function PUT(req: Request) {
  if (!isCommish(req)) return denied()
  try {
    const body = (await req.json()) as Partial<Season>
    const cur = await getSeason()
    const next: Season = {
      ...cur,
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 60) : cur.name,
      year: Number.isInteger(body.year) ? Number(body.year) : cur.year,
      pointsTable: Array.isArray(body.pointsTable) ? body.pointsTable.map(Number).filter(n => Number.isFinite(n) && n >= 0).slice(0, 40) : cur.pointsTable,
      bestOf: body.bestOf === null ? null : Number.isInteger(body.bestOf) && Number(body.bestOf) > 0 ? Number(body.bestOf) : cur.bestOf,
      players: Array.isArray(body.players)
        ? body.players.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim()).map(p => ({
            id: p.id, name: p.name.trim().slice(0, 40), ghinNumber: p.ghinNumber ? String(p.ghinNumber) : null,
            handicapIndex: p.handicapIndex == null || !Number.isFinite(Number(p.handicapIndex)) ? null : Number(p.handicapIndex),
          }))
        : cur.players,
    }
    await saveSeason(next)
    return NextResponse.json({ season: next })
  } catch (e) { return fail(e) }
}
