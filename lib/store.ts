import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { getDb } from '@/lib/firebase-admin'
import { emptyMatch } from '@/lib/bracket'
import type { Match, Season } from '@/lib/types'

// Firestore in production. With LOCAL_STORE=1 (dev and browser tests) everything lives in
// .data/db.json instead, so the app runs with no Firebase project.
const local = () => process.env.LOCAL_STORE === '1'
const FILE = '.data/db.json'
type Db = { seasons: Record<string, Season>; matches: Record<string, Match> }

function readLocal(): Db {
  try { return JSON.parse(readFileSync(FILE, 'utf8')) } catch { return { seasons: {}, matches: {} } }
}
function writeLocal(db: Db) {
  mkdirSync('.data', { recursive: true })
  writeFileSync(FILE, JSON.stringify(db, null, 1))
}

export const SEASON_ID = 'current'
const matchKey = (id: string) => `${SEASON_ID}-${id}`

export function newSeason(): Season {
  return { id: SEASON_ID, name: 'The Annual 2027', year: 2027, players: [], teams: [], allowance: 80 }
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

export async function listMatches(): Promise<Match[]> {
  if (local()) return Object.values(readLocal().matches).filter(m => m.seasonId === SEASON_ID)
  return (await getDb().collection('matches').where('seasonId', '==', SEASON_ID).get()).docs.map(d => d.data() as Match)
}

export async function getMatch(id: string): Promise<Match> {
  if (local()) return readLocal().matches[matchKey(id)] ?? emptyMatch(id, SEASON_ID)
  const snap = await getDb().collection('matches').doc(matchKey(id)).get()
  return snap.exists ? (snap.data() as Match) : emptyMatch(id, SEASON_ID)
}

// Read-modify-write of one match, in a transaction so two phones saving at once don't clobber.
export async function updateMatch(id: string, fn: (m: Match) => Match | null): Promise<Match | null> {
  if (local()) {
    const db = readLocal()
    db.matches ??= {}
    const next = fn(db.matches[matchKey(id)] ?? emptyMatch(id, SEASON_ID))
    if (!next) return null
    next.updatedAt = Date.now()
    db.matches[matchKey(id)] = next
    writeLocal(db)
    return next
  }
  const db = getDb()
  const ref = db.collection('matches').doc(matchKey(id))
  return db.runTransaction(async tx => {
    const snap = await tx.get(ref)
    const next = fn(snap.exists ? (snap.data() as Match) : emptyMatch(id, SEASON_ID))
    if (!next) return null
    next.updatedAt = Date.now()
    tx.set(ref, next)
    return next
  })
}

// Wipes the season and every match (used to clear the demo before the real season).
export async function resetAll(): Promise<void> {
  if (local()) { writeLocal({ seasons: {}, matches: {} }); return }
  const db = getDb()
  const snap = await db.collection('matches').where('seasonId', '==', SEASON_ID).get()
  const batch = db.batch()
  snap.docs.forEach(d => batch.delete(d.ref))
  batch.delete(db.collection('seasons').doc(SEASON_ID))
  await batch.commit()
}

export async function saveMatch(m: Match): Promise<void> {
  m.updatedAt = Date.now()
  if (local()) { const db = readLocal(); db.matches ??= {}; db.matches[matchKey(m.id)] = m; writeLocal(db); return }
  await getDb().collection('matches').doc(matchKey(m.id)).set(m)
}
