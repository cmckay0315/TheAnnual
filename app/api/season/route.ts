export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getSeason, listMatches, saveSeason } from '@/lib/store'
import { isCommish, newCode, publicSeason } from '@/lib/auth'
import { denied, fail } from '@/lib/api'
import type { Season, Team } from '@/lib/types'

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
    }
    await saveSeason(next)
    return NextResponse.json({ season: next })
  } catch (e) { return fail(e) }
}
