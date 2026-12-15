'use client'

import { authHeaders } from '@/lib/client'
import type { Match } from '@/lib/types'

// Holes saved on this phone but not yet on the server (no signal on the course), from The Wager.
// Kept per match in localStorage and replayed oldest first once there's signal, one send at a time.
export interface PendingHole { hole: number; scores: Record<string, number | null> }

const key = (id: string) => `annual-pending-${id}`

export function readPending(id: string): PendingHole[] {
  try { return JSON.parse(localStorage.getItem(key(id)) ?? '[]') } catch { return [] }
}
function writePending(id: string, list: PendingHole[]) {
  try { list.length ? localStorage.setItem(key(id), JSON.stringify(list)) : localStorage.removeItem(key(id)) } catch {}
}

export function queueHole(id: string, h: PendingHole) {
  writePending(id, [...readPending(id).filter(x => x.hole !== h.hole), h])
}

// Queued scores on top of the server's copy, so the card shows what was entered here.
export function withPending(m: Match): Match {
  const list = readPending(m.id)
  if (!list.length) return m
  const scores = { ...m.scores }
  for (const h of list) for (const [pid, v] of Object.entries(h.scores)) {
    const row = [...(scores[pid] ?? Array(18).fill(null))]
    row[h.hole - 1] = v
    scores[pid] = row
  }
  return { ...m, scores }
}

type Sent = { left: number; match: Match | null }
const sending: Record<string, Promise<Sent>> = {}
export function flushPending(id: string): Promise<Sent> {
  const run = (sending[id] ?? Promise.resolve({ left: 0, match: null })).catch(() => null).then(() => sendQueued(id))
  sending[id] = run
  return run
}

async function sendQueued(id: string): Promise<Sent> {
  let list = readPending(id)
  let match: Match | null = null
  while (list.length) {
    const h = list[0]
    try {
      const res = await fetch(`/api/matches/${id}/scores`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(h) })
      if (res.status === 403 || res.status === 409) { writePending(id, []); return { left: 0, match } } // can't ever send
      if (!res.ok) throw new Error(String(res.status))
      match = (await res.json()).match
    } catch {
      return { left: list.length, match }
    }
    list = readPending(id).filter(x => JSON.stringify(x) !== JSON.stringify(h))
    writePending(id, list)
  }
  return { left: 0, match }
}

const CACHE = 'annual-season-cache'
export function cacheSeason(v: unknown) { try { localStorage.setItem(CACHE, JSON.stringify(v)) } catch {} }
export function cachedSeason<T>(): T | null { try { return JSON.parse(localStorage.getItem(CACHE) ?? 'null') } catch { return null } }
