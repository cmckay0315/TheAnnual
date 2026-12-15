import { GhinClient, AuthenticationError, type GhinError } from '@spicygolf/ghin'
import { ghinLogin, tokenSecondsLeft } from '@/lib/ghin-session'
import type { CourseHole } from '@/lib/types'

export interface GhinGolfer {
  ghinNumber: string
  firstName: string
  lastName: string
  handicapIndex: number | null
  club: string
  city: string
  state: string
  match?: 'name' | 'surname'
}

export interface GhinCourse {
  id: number
  name: string
  city: string
  state: string
}

export interface GhinTee {
  id: number
  name: string
  gender: string
  rating: number
  slope: number
  par: number
  yards: number | null
  holes: CourseHole[]
}

export type LookupFailure = { code: 'not_configured' | 'auth_failed' | 'unavailable'; message: string }

export const failureStatus: Record<LookupFailure['code'], number> = {
  not_configured: 503,
  auth_failed: 502,
  unavailable: 502,
}

let client: GhinClient | null = null
// Our own login token (see ghin-session.ts), handed to the client through its token cache.
let token: string | undefined

async function getClient(): Promise<GhinClient | LookupFailure> {
  const username = process.env.GHIN_EMAIL ?? process.env.GHIN_USERNAME
  const password = process.env.GHIN_PASSWORD
  if (!username || !password) {
    return { code: 'not_configured', message: 'GHIN login is not set up on the server (GHIN_EMAIL / GHIN_PASSWORD).' }
  }
  if (tokenSecondsLeft(token) < 60) {
    const login = await ghinLogin(username, password)
    // If our login fails, the client falls back to its own login (and its own error).
    token = login.ok ? login.token : undefined
    if (!login.ok) console.error('GHIN fresh-session login failed', login.step, login.status, login.said)
  }
  client ??= new GhinClient({ username, password, cache: { read: () => token, write: (v: string) => { token = v } } })
  return client
}

function toFailure(error: GhinError): LookupFailure {
  if (error instanceof AuthenticationError) {
    client = null
    token = undefined
    console.error('GHIN auth failed', error.statusCode, error.message, (error as { cause?: Error }).cause?.message)
    return { code: 'auth_failed', message: 'GHIN rejected the server login. Check GHIN_EMAIL and GHIN_PASSWORD.' }
  }
  console.error('GHIN error', error.code, error.statusCode, error.message)
  return { code: 'unavailable', message: 'GHIN is not responding right now.' }
}

// GHIN sends plus handicaps as strings like "+1.2"; our math treats them as negative indexes.
export function parseHandicap(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string' || !value.trim()) return null
  const s = value.trim()
  const n = parseFloat(s.replace('+', ''))
  if (!Number.isFinite(n)) return null
  return s.startsWith('+') ? -n : n
}

type GolferRow = {
  ghin: number
  first_name?: string | null
  last_name: string
  handicap_index?: unknown
  hi_display?: string | null
  club_name?: string | null
  association_name?: string | null
  state?: string | null
  city?: string | null
  is_home_club?: boolean | null
}

function toGolfer(g: GolferRow): GhinGolfer {
  return {
    ghinNumber: String(g.ghin),
    firstName: g.first_name ?? '',
    lastName: g.last_name,
    handicapIndex: parseHandicap(g.hi_display) ?? parseHandicap(g.handicap_index),
    club: g.club_name ?? g.association_name ?? '',
    city: g.city ?? '',
    state: (g.state ?? '').replace(/^US-/, ''),
  }
}

// GHIN returns one row per club affiliation; keep one per golfer, preferring the home club.
function dedupe(rows: GolferRow[]): GolferRow[] {
  const byGhin = new Map<number, GolferRow>()
  for (const r of rows) {
    const existing = byGhin.get(r.ghin)
    if (!existing || (r.is_home_club && !existing.is_home_club)) byGhin.set(r.ghin, r)
  }
  return Array.from(byGhin.values())
}

export interface SearchAttempt {
  endpoint: 'golfers.json' | 'golfers/search.json'
  params: Record<string, string | number | boolean>
  outcome: string
}

type Shape = { endpoint: SearchAttempt['endpoint']; params: (name: Record<string, string>) => Record<string, string | number | boolean> }

// GHIN's golfer-search parameters are undocumented and a wrongly shaped request returns zero rows
// rather than an error, so keep a list of plausible shapes and use the first one that answers.
function searchShapes(state?: string): Shape[] {
  const paging = { per_page: 100, page: 1 }
  const where = (style: 'plain' | 'prefixed'): Record<string, string> =>
    state ? { state: style === 'plain' ? state : `US-${state}`, country: 'USA' } : {}
  const global = (style: 'plain' | 'prefixed'): Shape => ({
    endpoint: 'golfers.json',
    params: name => ({ ...name, ...where(style), ...paging, from_ghin: true, status: 'Active', sorting_criteria: 'full_name', order: 'asc' }),
  })
  const search = (style: 'plain' | 'prefixed'): Shape => ({
    endpoint: 'golfers/search.json',
    params: name => ({ ...name, ...where(style), ...paging, status: 'Active' }),
  })
  return state ? [global('plain'), search('plain'), search('prefixed'), global('prefixed')] : [global('plain'), search('plain')]
}

const NICKNAMES: string[][] = [
  ['andrew', 'andy', 'drew'], ['william', 'bill', 'billy', 'will', 'willie', 'liam'], ['robert', 'bob', 'bobby', 'rob', 'robbie', 'bert'],
  ['richard', 'rick', 'ricky', 'rich', 'richie', 'dick'], ['james', 'jim', 'jimmy', 'jamie'], ['john', 'jack', 'johnny', 'jon'],
  ['jonathan', 'jon', 'jonny'], ['joseph', 'joe', 'joey'], ['michael', 'mike', 'mikey', 'mick'], ['christopher', 'chris', 'kit'],
  ['christian', 'chris'], ['daniel', 'dan', 'danny'], ['david', 'dave', 'davey'], ['thomas', 'tom', 'tommy'],
  ['anthony', 'tony'], ['matthew', 'matt'], ['nicholas', 'nick', 'nicky'], ['patrick', 'pat', 'patty'],
  ['steven', 'steve'], ['stephen', 'steve'], ['kenneth', 'ken', 'kenny'], ['ronald', 'ron', 'ronnie'],
  ['gregory', 'greg'], ['jeffrey', 'jeff'], ['geoffrey', 'jeff', 'geoff'], ['lawrence', 'larry'], ['edward', 'ed', 'eddie', 'ted', 'ned'],
  ['samuel', 'sam', 'sammy'], ['benjamin', 'ben', 'benny'], ['alexander', 'alex', 'al'], ['charles', 'charlie', 'chuck', 'chas'],
  ['henry', 'hank', 'harry'], ['harold', 'harry', 'hal'], ['timothy', 'tim', 'timmy'], ['zachary', 'zach', 'zack'],
  ['douglas', 'doug'], ['donald', 'don', 'donnie'], ['gerald', 'jerry', 'gerry'], ['frederick', 'fred', 'freddie'],
  ['raymond', 'ray'], ['phillip', 'phil'], ['philip', 'phil'], ['peter', 'pete'], ['eugene', 'gene'], ['terrence', 'terry'],
  ['jacob', 'jake'], ['joshua', 'josh'], ['katherine', 'kate', 'kathy', 'katie'], ['elizabeth', 'liz', 'beth', 'betsy', 'lizzie'],
  ['margaret', 'maggie', 'meg', 'peggy'], ['jennifer', 'jen', 'jenny'], ['susan', 'sue', 'susie'], ['patricia', 'pat', 'patty', 'trish'],
]

function nameVariants(first: string): Set<string> {
  const f = first.toLowerCase()
  const out = new Set([f])
  for (const group of NICKNAMES) if (group.includes(f)) group.forEach(n => out.add(n))
  return out
}

// 0 = exact first name, 1 = nickname of it, 2 = one name starts with the other, 3 = same last name only.
function firstNameRank(row: GolferRow, first: string): number {
  const want = first.trim().toLowerCase()
  const have = (row.first_name ?? '').trim().toLowerCase()
  if (!want) return 0
  if (have === want) return 0
  if (nameVariants(want).has(have)) return 1
  if (have && (have.startsWith(want) || want.startsWith(have))) return 2
  return 3
}

const MAX_RESULTS = 30

export async function searchGolfers(
  q: { firstName?: string; lastName: string; state?: string },
  trace?: SearchAttempt[]
): Promise<GhinGolfer[] | LookupFailure> {
  const c = await getClient()
  if (!(c instanceof GhinClient)) return c

  const run = async (shape: Shape, name: Record<string, string>): Promise<GolferRow[] | GhinError> => {
    const params = shape.params(name)
    const request = params as never
    const result = shape.endpoint === 'golfers.json' ? await c.golfers.globalSearch(request) : await c.golfers.search(request)
    if (result.isErr()) {
      trace?.push({ endpoint: shape.endpoint, params, outcome: `error ${result.error.statusCode ?? ''} ${result.error.code}: ${result.error.message}`.slice(0, 300) })
      return result.error
    }
    trace?.push({ endpoint: shape.endpoint, params, outcome: `${result.value.length} row(s)` })
    return result.value as GolferRow[]
  }

  // Search by last name only so every golfer with that surname is a candidate, then rank by first
  // name: an exact-first-name search would hide "Andrew Collins" behind a different "Andy Collins".
  const shapes = searchShapes(q.state)
  let rows: GolferRow[] = []
  let lastError: GhinError | null = null
  let answered = false
  for (const shape of shapes) {
    const result = await run(shape, { last_name: q.lastName })
    if (result instanceof AuthenticationError) return toFailure(result)
    if (!Array.isArray(result)) { lastError = result; continue }
    answered = true
    if (result.length) { rows = result; break }
  }

  // A very common surname can push the right golfer past the first page; ask for the first name too.
  if (q.firstName && rows.length >= 100) {
    for (const shape of shapes) {
      const result = await run(shape, { last_name: q.lastName, first_name: q.firstName })
      if (Array.isArray(result) && result.length) { rows = [...result, ...rows]; break }
    }
  }

  if (!rows.length) {
    if (trace?.length) console.warn('GHIN golfer search found nobody', JSON.stringify(trace))
    return lastError && !answered ? toFailure(lastError) : []
  }

  const ranked = dedupe(rows)
    .map((row, order) => ({ row, order, rank: firstNameRank(row, q.firstName ?? '') }))
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
  return ranked.slice(0, MAX_RESULTS).map(r => ({ ...toGolfer(r.row), match: r.rank === 3 ? 'surname' as const : 'name' as const }))
}

export async function getGolfers(ghinNumbers: number[]): Promise<GhinGolfer[] | LookupFailure> {
  const c = await getClient()
  if (!(c instanceof GhinClient)) return c
  const result = await c.golfers.getMany(ghinNumbers, { status: null })
  if (result.isErr()) return toFailure(result.error)
  return (result.value.golfers as GolferRow[]).map(toGolfer)
}

export async function searchCourses(q: { name: string; state?: string }): Promise<GhinCourse[] | LookupFailure> {
  const c = await getClient()
  if (!(c instanceof GhinClient)) return c
  const result = await c.courses.search({ name: q.name, ...(q.state ? { state: `US-${q.state}` } : {}) })
  if (result.isErr()) return toFailure(result.error)
  return result.value.courses
    .filter(r => String(r.CourseStatus).toUpperCase() !== 'INACTIVE')
    .slice(0, 25)
    .map(r => ({
      id: r.CourseID,
      name: courseDisplayName(r.FacilityName, r.CourseName),
      city: r.City ?? '',
      state: (r.State ?? '').replace(/^US-/, ''),
    }))
}

export async function getCourseTees(courseId: number): Promise<{ name: string; tees: GhinTee[] } | LookupFailure> {
  const c = await getClient()
  if (!(c instanceof GhinClient)) return c
  const result = await c.courses.getDetails({ course_id: courseId, tee_set_status: 'Active' })
  if (result.isErr()) return toFailure(result.error)
  const course = result.value
  const facility = course.Facility?.FacilityName
  const tees: GhinTee[] = []
  for (const t of course.TeeSets) {
    const total = t.Ratings.find(r => r.RatingType === 'Total')
    const holes = [...t.Holes].sort((a, b) => a.Number - b.Number)
    if (!total || holes.length !== 18) continue
    const hasLayout = holes.every(h => h.Par && h.Allocation)
    tees.push({
      id: t.TeeSetRatingId,
      name: t.TeeSetRatingName,
      gender: t.Gender ?? '',
      rating: total.CourseRating,
      slope: total.SlopeRating,
      par: t.TotalPar ?? holes.reduce((s, h) => s + (h.Par ?? 0), 0),
      yards: t.TotalYardage ?? null,
      holes: hasLayout ? holes.map(h => ({ number: h.Number, par: h.Par!, strokeIndex: h.Allocation! })) : [],
    })
  }
  tees.sort((a, b) => (a.gender === b.gender ? (b.yards ?? 0) - (a.yards ?? 0) : a.gender === 'Male' ? -1 : 1))
  return {
    name: courseDisplayName(facility, course.CourseName),
    tees,
  }
}

// "Pine Needles Lodge & GC" + "Pine Needles" reads best as "Pine Needles"; "Pinehurst Resort" + "No. 2" needs both.
export function courseDisplayName(facility: string | null | undefined, course: string): string {
  if (!facility || !course || facility === course) return course || facility || ''
  if (facility.toLowerCase().includes(course.toLowerCase())) return course
  return `${facility} · ${course}`
}

export function isFailure(v: unknown): v is LookupFailure {
  return typeof v === 'object' && v !== null && 'code' in v && 'message' in v && !Array.isArray(v)
}

// For /api/health: tries a real GHIN request with a fresh login and reports what GHIN said (status
// and its error text, never the credentials), plus easy-to-miss problems with the stored values.
export async function ghinCheck() {
  const email = process.env.GHIN_EMAIL ?? process.env.GHIN_USERNAME ?? ''
  const password = process.env.GHIN_PASSWORD ?? ''
  const settings = {
    email: email ? email.replace(/^(.{2}).*(@.*)$/, '$1***$2') : 'missing',
    emailHasSpaces: email !== email.trim(),
    passwordLength: password.length,
    passwordHasSpacesAtEnds: password !== password.trim(),
    passwordWrappedInQuotes: /^["'].*["']$/.test(password),
  }
  if (!email || !password) return { ok: false, settings, result: 'GHIN_EMAIL or GHIN_PASSWORD is missing' }
  // 1. Our fresh-session login, then a real course search with it.
  const login = await ghinLogin(email, password)
  let freshSession: Record<string, unknown> = login.ok ? { login: 'ok' } : { login: 'failed', step: login.step, status: login.status, ghinSaid: login.said }
  if (login.ok) {
    let t: string | undefined = login.token
    const c = new GhinClient({ username: email, password, cache: { read: () => t, write: (v: string) => { t = v } } })
    const r = await c.courses.search({ name: 'Pebble Beach' })
    freshSession = r.isOk() ? { login: 'ok', search: `found ${r.value.courses.length} courses` } : { login: 'ok', search: 'failed', status: r.error.statusCode ?? null, ghinSaid: ((r.error as { cause?: Error }).cause?.message ?? r.error.message).slice(0, 300) }
  }
  // 2. The client library's own login.
  const plain = new GhinClient({ username: email, password })
  const res = await plain.courses.search({ name: 'Pebble Beach' })
  const e = res.isErr() ? (res.error as GhinError & { cause?: Error }) : null
  const library = res.isOk() ? { search: `found ${res.value.courses.length} courses` } : { search: 'failed', status: e!.statusCode ?? null, ghinSaid: (e!.cause?.message ?? e!.message).slice(0, 300) }
  return { ok: freshSession.search !== undefined && freshSession.search !== 'failed', settings, freshSession, library }
}
