import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { getDb } from '@/lib/firebase-admin'
import { DEFAULT_POINTS } from '@/lib/best-ball'
import type { GolfEvent, Season } from '@/lib/types'

// Firestore in production. With LOCAL_STORE=1 (dev and browser tests) everything lives in
// .data/db.json instead, so the app runs with no Firebase project.
const local = () => process.env.LOCAL_STORE === '1'
const FILE = '.data/db.json'
type Db = { seasons: Record<string, Season>; events: Record<string, GolfEvent> }

function readLocal(): Db {
  try { return JSON.parse(readFileSync(FILE, 'utf8')) } catch { return { seasons: {}, events: {} } }
}
function writeLocal(db: Db) {
  mkdirSync('.data', { recursive: true })
  writeFileSync(FILE, JSON.stringify(db, null, 1))
}

export const SEASON_ID = 'current'

export function newSeason(): Season {
  const year = new Date().getFullYear()
  return { id: SEASON_ID, name: `The Annual ${year}`, year, players: [], pointsTable: DEFAULT_POINTS, bestOf: null }
}

export async function getSeason(): Promise<Season> {
  if (local()) return readLocal().seasons[SEASON_ID] ?? newSeason()
  const snap = await getDb().collection('seasons').doc(SEASON_ID).get()
  return snap.exists ? (snap.data() as Season) : newSeason()
}

export async function saveSeason(season: Season): Promise<void> {
  if (local()) { const db = readLocal(); db.seasons[season.id] = season; writeLocal(db); return }
  await getDb().collection('seasons').doc(season.id).set(season)
}

export async function listEvents(seasonId = SEASON_ID): Promise<GolfEvent[]> {
  const list = local()
    ? Object.values(readLocal().events).filter(e => e.seasonId === seasonId)
    : (await getDb().collection('events').where('seasonId', '==', seasonId).get()).docs.map(d => d.data() as GolfEvent)
  return list.sort((a, b) => a.date.localeCompare(b.date))
}

export async function getEvent(id: string): Promise<GolfEvent | null> {
  if (local()) return readLocal().events[id] ?? null
  const snap = await getDb().collection('events').doc(id).get()
  return snap.exists ? (snap.data() as GolfEvent) : null
}

export async function saveEvent(event: GolfEvent): Promise<void> {
  event.updatedAt = Date.now()
  if (local()) { const db = readLocal(); db.events[event.id] = event; writeLocal(db); return }
  await getDb().collection('events').doc(event.id).set(event)
}

export async function deleteEvent(id: string): Promise<void> {
  if (local()) { const db = readLocal(); delete db.events[id]; writeLocal(db); return }
  await getDb().collection('events').doc(id).delete()
}

// Read-modify-write of one event, in a transaction so two groups saving at once don't clobber.
export async function updateEvent(id: string, fn: (e: GolfEvent) => GolfEvent | null): Promise<GolfEvent | null> {
  if (local()) {
    const db = readLocal()
    const cur = db.events[id]
    if (!cur) return null
    const next = fn(cur)
    if (!next) return null
    next.updatedAt = Date.now()
    db.events[id] = next
    writeLocal(db)
    return next
  }
  const db = getDb()
  const ref = db.collection('events').doc(id)
  return db.runTransaction(async tx => {
    const snap = await tx.get(ref)
    if (!snap.exists) return null
    const next = fn(snap.data() as GolfEvent)
    if (!next) return null
    next.updatedAt = Date.now()
    tx.set(ref, next)
    return next
  })
}
