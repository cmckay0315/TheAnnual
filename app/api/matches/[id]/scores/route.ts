export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getSeason, listMatches, updateMatch } from '@/lib/store'
import { isCommish, teamFromCode } from '@/lib/auth'
import { SLOTS, resolveBracket } from '@/lib/bracket'
import { freezeMatchPlayers } from '@/lib/match-play'
import { denied, fail, notFound } from '@/lib/api'
import type { Team } from '@/lib/types'

// Saves one hole for the match: { hole, scores: { playerId: gross | null } }. Either team's code
// can score the whole match (both teams play together). A POST with no scores checks the code.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  if (!SLOTS.some(s => s.id === params.id)) return notFound()
  try {
    const body = await req.json()
    const hole = Number(body.hole)
    if (!Number.isInteger(hole) || hole < 1 || hole > 18) return NextResponse.json({ error: 'Bad hole' }, { status: 400 })
    const [season, matches] = await Promise.all([getSeason(), listMatches()])
    const view = resolveBracket(season, matches).find(v => v.slot.id === params.id)!
    if (!view.teams[0] || !view.teams[1]) return NextResponse.json({ error: 'Both teams aren’t set yet.' }, { status: 409 })
    const teams = view.teams as [Team, Team]
    const commish = isCommish(req)
    const mine = teamFromCode(req, season)
    if (!commish && !teams.some(t => t.id === mine)) return denied()

    const ids = teams.flatMap(t => t.playerIds)
    const match = await updateMatch(params.id, cur => {
      const next = { ...cur, scores: { ...cur.scores } }
      if (!next.players.length || next.teamIds.join() !== teams.map(t => t.id).join()) {
        next.players = freezeMatchPlayers(teams, season.players, next.course, season.allowance, next.players, season.maxIndex ?? null)
        next.teamIds = teams.map(t => t.id)
      }
      for (const [pid, raw] of Object.entries(body.scores ?? {})) {
        if (!ids.includes(pid)) continue
        const v = raw == null || raw === '' ? null : Number(raw)
        if (v !== null && !(Number.isInteger(v) && v >= 1 && v <= 15)) continue
        const row = [...(next.scores[pid] ?? Array(18).fill(null))]
        row[hole - 1] = v
        next.scores[pid] = row
      }
      return next
    })
    return NextResponse.json({ match })
  } catch (e) { return fail(e) }
}
