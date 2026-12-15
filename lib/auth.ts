import { timingSafeEqual } from 'node:crypto'
import type { GolfEvent } from '@/lib/types'
export { newId } from '@/lib/ids'

// The commissioner signs in with COMMISSIONER_PIN, sent on each request as x-commish-pin.
// Groups score with their team's 4-digit code, sent as x-team-code.
function same(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export function isCommish(req: Request): boolean {
  const pin = process.env.COMMISSIONER_PIN?.trim()
  if (!pin) return process.env.LOCAL_STORE === '1' // no PIN set: open only for local dev/tests
  return same(req.headers.get('x-commish-pin')?.trim() ?? '', pin)
}

export function canScoreTeam(req: Request, event: GolfEvent, teamId: string): boolean {
  if (isCommish(req)) return true
  const team = event.teams.find(t => t.id === teamId)
  return !!team && same(req.headers.get('x-team-code')?.trim() ?? '', team.code)
}

// What a viewer sees: no team codes.
export function publicEvent(event: GolfEvent): GolfEvent {
  return { ...event, teams: event.teams.map(t => ({ ...t, code: '' })) }
}

export function newCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000))
}
