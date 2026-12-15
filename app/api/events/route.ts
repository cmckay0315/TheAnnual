export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { SEASON_ID, saveEvent } from '@/lib/store'
import { isCommish, newId } from '@/lib/auth'
import { denied, fail } from '@/lib/api'
import type { GolfEvent } from '@/lib/types'

export async function POST(req: Request) {
  if (!isCommish(req)) return denied()
  try {
    const body = await req.json().catch(() => ({}))
    const event: GolfEvent = {
      id: newId(), seasonId: SEASON_ID,
      name: String(body.name || 'New event').slice(0, 60),
      date: /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : new Date().toISOString().slice(0, 10),
      course: null, allowance: 85, bestBalls: 1, players: [], teams: [], scores: {}, status: 'setup',
    }
    await saveEvent(event)
    return NextResponse.json({ event })
  } catch (e) { return fail(e) }
}
