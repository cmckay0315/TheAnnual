import type { Season, SeasonEvent } from '@/lib/types'

// The two set pieces of the season. The commissioner edits these from the gear page.
export const DEFAULT_EVENTS: SeasonEvent[] = [
  {
    id: 'opening',
    name: 'Opening Day',
    when: 'January',
    venue: 'The Plantation, Indio, California',
    course: null,
    about: 'The season opens in the desert. All eight teams play the first round of the winners bracket: 1 v 8, 4 v 5, 2 v 7 and 3 v 6. Lose and you drop to the losers bracket. Lose twice and you’re done for the year.',
    slots: ['W1A', 'W1B', 'W1C', 'W1D'],
  },
  {
    id: 'finale',
    name: 'The Finale',
    when: 'November',
    venue: 'Pine Valley Golf Club, New Jersey',
    course: null,
    about: 'The championship. The team that comes through the winners bracket unbeaten meets the team that survives the losers bracket. If the losers-bracket team wins, both have lost once, and a deciding final settles it.\n\nPine Valley sits in the pine barrens of southern New Jersey. George Crump began building it in 1913, with help from H.S. Colt, and it has long been ranked the best course in the world.',
    slots: ['F1', 'F2'],
  },
]

export function seasonEvents(season: Pick<Season, 'events'>): SeasonEvent[] {
  return season.events?.length ? season.events : DEFAULT_EVENTS
}

// How an index is shown: plus handicaps as +1.2.
export function showIndex(i: number | null | undefined): string {
  if (i == null) return '—'
  return i < 0 ? `+${(-i).toFixed(1)}` : i.toFixed(1)
}
