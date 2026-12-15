export interface CourseHole {
  number: number
  par: number
  strokeIndex: number
}

// A member of the season. The index here is the latest known; each match freezes its own copy.
export interface Player {
  id: string
  name: string
  ghinNumber?: string | null
  handicapIndex: number | null
}

// One of the season's eight two-man teams. Seed 1–8 sets the opening-day draw.
export interface Team {
  id: string
  name: string
  playerIds: string[]
  code: string
  seed: number
}

export interface Season {
  id: string
  name: string
  year: number
  players: Player[]
  teams: Team[]
  allowance: number // percent of course handicap, strokes then given off the low man
  // Highest index a player plays off (plus handicaps aren't affected). Null: no cap.
  maxIndex?: number | null
  // The season's set-piece events (opening day, the finale). Missing: the defaults in lib/events.ts.
  events?: SeasonEvent[]
}

// An event of the season: where and when, the course, its story, and the bracket matches played there.
export interface SeasonEvent {
  id: string
  name: string
  when: string // free text, e.g. "Sat, Jan 16, 2027" or "January 2027"
  venue: string
  course: EventCourse | null
  about: string
  slots: string[] // bracket slot ids played at this event
}

export interface EventCourse {
  ghinCourseId?: number | null
  name: string
  tee: string
  rating: number
  slope: number
  par: number
  yards?: number | null
  holes: CourseHole[]
}

// A player's handicap as frozen for one match.
export interface MatchPlayer {
  playerId: string
  name: string
  handicapIndex: number | null
  courseHandicap: number
  // Strokes received in this match: course handicap × allowance, off the low man.
  strokes: number
}

// A bracket slot's stored state. Who plays comes from the bracket (lib/bracket.ts).
export interface Match {
  id: string // slot id, e.g. W1A
  seasonId: string
  date: string | null // YYYY-MM-DD
  venue: string
  course: EventCourse | null
  players: MatchPlayer[]
  teamIds: string[] // the two teams the handicaps were frozen for
  scores: Record<string, (number | null)[]> // scores[playerId][hole-1] = gross
  // Set by the commissioner for a playoff after all square, a concession or a forfeit.
  winnerOverride: string | null
  updatedAt?: number
}
