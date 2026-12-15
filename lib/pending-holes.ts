'use client'

import { authHeaders } from '@/lib/client'
import type { GolfEvent } from '@/lib/types'

// Holes saved on this phone but not yet on the server (no signal on the course), from The Wager.
// Kept per event in localStorage and replayed oldest first once there's signal, one send at a time.
export interface PendingHole { teamId: string; hole: number; scores: Record<string, number | null> }

const key = (eventId: string) => `annual-pending-${eventId}`
const cacheKey = (eventId: string) => `annual-event-${eventId}`

export function readPending(eventId: string): PendingHole[] {
  try { return JSON.parse(localStorage.getItem(key(eventId)) ?? '[]') } catch { return [] }
}
function writePending(eventId: string, list: PendingHole[]) {
  try { list.length ? localStorage.setItem(key(eventId), JSON.stringify(list)) : localStorage.removeItem(key(eventId)) } catch {}
}

// A re-save of the same hole replaces the queued one.
export function queueHole(eventId: string, h: PendingHole) {
  writePending(eventId, [...readPending(eventId).filter(x => !(x.teamId === h.teamId && x.hole === h.hole)), h])
}

// Puts queued scores on top of the server's copy so the card shows what was entered here.
export function withPending(event: GolfEvent): GolfEvent {
  const list = readPending(event.id)
  if (!list.length) return event
  const scores = { ...event.scores }
  for (const h of list) for (const [pid, v] of Object.entries(h.scores)) {
    const row = [...(scores[pid] ?? Array(18).fill(null))]
    row[h.hole - 1] = v
    scores[pid] = row
  }
  return { ...event, scores }
}

const sending: Record<string, Promise<{ left: number; event: GolfEvent | null }>> = {}
export function flushPending(eventId: string) {
  const run = (sending[eventId] ?? Promise.resolve({ left: 0, event: null })).catch(() => null).then(() => sendQueued(eventId))
  sending[eventId] = run
  return run
}

async function sendQueued(eventId: string): Promise<{ left: number; event: GolfEvent | null }> {
  let list = readPending(eventId)
  let event: GolfEvent | null = null
  while (list.length) {
    const h = list[0]
    try {
      const res = await fetch(`/api/events/${eventId}/scores`, { method: 'POST', headers: authHeaders(eventId), body: JSON.stringify(h) })
      if (res.status === 403 || res.status === 409) { writePending(eventId, []); return { left: 0, event } } // can't ever send
      if (!res.ok) throw new Error(String(res.status))
      event = (await res.json()).event
    } catch {
      return { left: list.length, event }
    }
    list = readPending(eventId).filter(x => JSON.stringify(x) !== JSON.stringify(h))
    writePending(eventId, list)
  }
  return { left: 0, event }
}

export function cacheEvent(event: GolfEvent) {
  try { localStorage.setItem(cacheKey(event.id), JSON.stringify(event)) } catch {}
}
export function cachedEvent(id: string): GolfEvent | null {
  try { return JSON.parse(localStorage.getItem(cacheKey(id)) ?? 'null') } catch { return null }
}
