import { timingSafeEqual } from 'node:crypto'
import type { Season } from '@/lib/types'
export { newId } from '@/lib/ids'

// The commissioner signs in with COMMISSIONER_PIN, sent on each request as x-commish-pin.
// A team scores its own matches with its 4-digit code, sent as x-team-code.
function same(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export function isCommish(req: Request): boolean {
  const pin = process.env.COMMISSIONER_PIN?.trim()
  if (!pin) return process.env.LOCAL_STORE === '1' // no PIN set: open only for local dev/tests
  return same(req.headers.get('x-commish-pin')?.trim() ?? '', pin)
}

// The team whose code was sent, if any.
export function teamFromCode(req: Request, season: Season): string | null {
  const code = req.headers.get('x-team-code')?.trim() ?? ''
  if (!code) return null
  return season.teams.find(t => t.code && same(code, t.code))?.id ?? null
}

// What a viewer sees: no team codes.
export function publicSeason(season: Season): Season {
  return { ...season, teams: season.teams.map(t => ({ ...t, code: '' })) }
}

export function newCode(taken: string[] = []): string {
  for (;;) {
    const c = String(Math.floor(1000 + Math.random() * 9000))
    if (!taken.includes(c)) return c
  }
}
