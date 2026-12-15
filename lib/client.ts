'use client'

import type { GolfEvent, Season } from '@/lib/types'

// What this phone remembers: the commissioner PIN and team codes per event.
const PIN = 'annual-commish-pin'
const codeKey = (eventId: string) => `annual-team-${eventId}`

export function getPin(): string {
  try { return localStorage.getItem(PIN) ?? '' } catch { return '' }
}
export function setPin(pin: string | null) {
  try { pin ? localStorage.setItem(PIN, pin) : localStorage.removeItem(PIN) } catch {}
}

export function getTeamAccess(eventId: string): { teamId: string; code: string } | null {
  try { return JSON.parse(localStorage.getItem(codeKey(eventId)) ?? 'null') } catch { return null }
}
export function setTeamAccess(eventId: string, v: { teamId: string; code: string } | null) {
  try { v ? localStorage.setItem(codeKey(eventId), JSON.stringify(v)) : localStorage.removeItem(codeKey(eventId)) } catch {}
}

export function authHeaders(eventId?: string): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' }
  const pin = getPin()
  if (pin) h['x-commish-pin'] = pin
  const team = eventId ? getTeamAccess(eventId) : null
  if (team) h['x-team-code'] = team.code
  return h
}

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error || `Error ${res.status}`)
  return body as T
}

export const api = {
  season: () => fetch('/api/season', { headers: authHeaders(), cache: 'no-store' }).then(r => json<{ season: Season; events: GolfEvent[] }>(r)),
  saveSeason: (s: Partial<Season>) => fetch('/api/season', { method: 'PUT', headers: authHeaders(), body: JSON.stringify(s) }).then(r => json<{ season: Season }>(r)),
  event: (id: string) => fetch(`/api/events/${id}`, { headers: authHeaders(id), cache: 'no-store' }).then(r => json<{ event: GolfEvent }>(r)),
  createEvent: (b: { name: string; date: string }) => fetch('/api/events', { method: 'POST', headers: authHeaders(), body: JSON.stringify(b) }).then(r => json<{ event: GolfEvent }>(r)),
  saveEvent: (id: string, b: Record<string, unknown>) => fetch(`/api/events/${id}`, { method: 'PUT', headers: authHeaders(id), body: JSON.stringify(b) }).then(r => json<{ event: GolfEvent }>(r)),
  deleteEvent: (id: string) => fetch(`/api/events/${id}`, { method: 'DELETE', headers: authHeaders(id) }).then(r => json<{ ok: true }>(r)),
  checkPin: (pin: string) => fetch('/api/commish', { method: 'POST', headers: { 'x-commish-pin': pin } }).then(r => r.ok),
}

export function formatDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y, m - 1, day).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}
