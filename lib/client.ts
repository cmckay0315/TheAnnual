'use client'

import type { Match, Season } from '@/lib/types'

// What this phone remembers: the commissioner PIN and its team's code.
const PIN = 'annual-commish-pin'
const TEAM = 'annual-team'

export function getPin(): string {
  try { return localStorage.getItem(PIN) ?? '' } catch { return '' }
}
export function setPin(pin: string | null) {
  try { pin ? localStorage.setItem(PIN, pin) : localStorage.removeItem(PIN) } catch {}
}

export function getTeamAccess(): { teamId: string; code: string } | null {
  try { return JSON.parse(localStorage.getItem(TEAM) ?? 'null') } catch { return null }
}
export function setTeamAccess(v: { teamId: string; code: string } | null) {
  try { v ? localStorage.setItem(TEAM, JSON.stringify(v)) : localStorage.removeItem(TEAM) } catch {}
}

export function authHeaders(): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' }
  const pin = getPin()
  if (pin) h['x-commish-pin'] = pin
  const team = getTeamAccess()
  if (team) h['x-team-code'] = team.code
  return h
}

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error || `Error ${res.status}`)
  return body as T
}

export const api = {
  season: () => fetch('/api/season', { headers: authHeaders(), cache: 'no-store' }).then(r => json<{ season: Season; matches: Match[] }>(r)),
  saveSeason: (s: Partial<Season>) => fetch('/api/season', { method: 'PUT', headers: authHeaders(), body: JSON.stringify(s) }).then(r => json<{ season: Season }>(r)),
  saveMatch: (id: string, b: Record<string, unknown>) => fetch(`/api/matches/${id}`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify(b) }).then(r => json<{ match: Match }>(r)),
  checkPin: (pin: string) => fetch('/api/commish', { method: 'POST', headers: { 'x-commish-pin': pin } }).then(async r => ({ ok: r.ok, noPin: !!(await r.json().catch(() => ({}))).noPin })),
}

export function formatDate(d: string | null): string {
  if (!d) return 'Date TBD'
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y, m - 1, day).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}
