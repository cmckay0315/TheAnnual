export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { isCommish } from '@/lib/auth'
import { resetAll, saveMatch, saveSeason } from '@/lib/store'
import { DEFAULT_EVENTS } from '@/lib/events'
import { demoMatches, demoSeason, DEMO_COURSE } from '@/lib/demo'
import { getCourseTees, isFailure } from '@/lib/ghin'
import { denied, fail } from '@/lib/api'
import type { EventCourse } from '@/lib/types'

// Commissioner: { action: 'load' } fills the app with the demo season; { action: 'clear' } wipes
// everything (season, players, teams and matches).
export async function POST(req: Request) {
  if (!isCommish(req)) return denied()
  try {
    const { action } = await req.json().catch(() => ({}))
    await resetAll()
    if (action === 'clear') return NextResponse.json({ ok: true })
    // The real Plantation layout from GHIN when it answers; a stand-in otherwise.
    let course: EventCourse = DEMO_COURSE
    if (process.env.GHIN_EMAIL) {
      const r = await getCourseTees(5648).catch(() => null)
      const tee = r && !isFailure(r) ? r.tees.find(t => t.holes.length === 18 && t.gender === 'Male') : null
      if (tee) course = { ghinCourseId: 5648, name: 'The Plantation', tee: tee.name, rating: tee.rating, slope: tee.slope, par: tee.par, yards: tee.yards, holes: tee.holes }
    }
    const season = { ...demoSeason(), events: DEFAULT_EVENTS.map(e => (e.id === 'opening' ? { ...e, when: 'Sat, Jan 16', course } : e)) }
    await saveSeason(season)
    for (const m of demoMatches(season, course)) await saveMatch(m)
    return NextResponse.json({ ok: true })
  } catch (e) { return fail(e) }
}
