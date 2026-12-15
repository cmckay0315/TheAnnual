import type { CourseHole } from '@/lib/types'

// Standard USGA stroke index allocation (hardcoded 18-hole default)
// Hole stroke indexes rank from 1 (hardest) to 18 (easiest)
const DEFAULT_STROKE_INDEXES = [1, 10, 3, 12, 5, 14, 7, 16, 9, 2, 11, 4, 13, 6, 15, 8, 17, 18]

export function calcCourseHandicap(handicapIndex: number, slope: number): number {
  return Math.round((handicapIndex * slope) / 113)
}

export function strokesOnHole(courseHandicap: number, strokeIndex: number): number {
  if (courseHandicap <= 0) return 0
  if (strokeIndex <= courseHandicap) {
    return 1 + Math.floor((courseHandicap - strokeIndex) / 18)
  }
  return 0
}

export function netScore(grossScore: number, courseHandicap: number, strokeIndex: number): number {
  return grossScore - strokesOnHole(courseHandicap, strokeIndex)
}

// Extra holes replay the course, so hole 19 plays as hole 1.
export function courseHoleNumber(holeNumber: number): number {
  return ((holeNumber - 1) % 18) + 1
}

export function defaultStrokeIndex(holeNumber: number): number {
  return DEFAULT_STROKE_INDEXES[courseHoleNumber(holeNumber) - 1]
}

export function normalizeCourseHoles(input: unknown): CourseHole[] | null {
  if (!Array.isArray(input) || input.length !== 18) return null
  const holes = input.map((h, i) => ({
    number: i + 1,
    par: Number((h as CourseHole)?.par),
    strokeIndex: Number((h as CourseHole)?.strokeIndex),
  }))
  const indexes = new Set(holes.map(h => h.strokeIndex))
  const valid = holes.every(h => Number.isInteger(h.par) && h.par >= 3 && h.par <= 6 && Number.isInteger(h.strokeIndex) && h.strokeIndex >= 1 && h.strokeIndex <= 18)
  return valid && indexes.size === 18 ? holes : null
}

export function holeStrokeIndex(holes: CourseHole[] | null | undefined, holeNumber: number): number {
  return holes?.[courseHoleNumber(holeNumber) - 1]?.strokeIndex ?? defaultStrokeIndex(holeNumber)
}

// Strokes "off the low man": the lowest course handicap plays at 0 and everyone else gets the
// difference (18 vs 10 → the 18 gets 8 strokes on the 8 hardest holes). A handicap allowance
// (e.g. 80% for skins) is applied to each course handicap and rounded first, the USGA way.
// Safe to apply twice at 100%.
export function playingHandicaps<T extends { courseHandicap: number }>(players: T[], percent = 100): T[] {
  if (!players.length) return players
  const allowed = players.map(p => Math.round((p.courseHandicap * percent) / 100))
  // On your own (a solo round) there's no low man: you play your full course handicap.
  const low = players.length > 1 ? Math.min(...allowed) : 0
  return players.map((p, i) => ({ ...p, courseHandicap: allowed[i] - low }))
}

// The handicap allowance chosen at setup (any game); 100% when missing or invalid.
export function handicapPercentFor(game: { handicapPercent?: unknown }): number {
  const n = Number(game.handicapPercent)
  return game.handicapPercent != null && Number.isFinite(n) && n >= 0 && n <= 100 ? n : 100
}
