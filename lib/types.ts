export interface CourseHole {
  number: number
  par: number
  strokeIndex: number
}

// A member of the season. The index here is the latest known; each event freezes its own copy.
export interface Player {
  id: string
  name: string
  ghinNumber?: string | null
  handicapIndex: number | null
}

export interface Season {
  id: string
  name: string
  year: number
  players: Player[]
  // Points for 1st, 2nd, 3rd… place in an event. Ties split the points of the places they cover.
  pointsTable: number[]
  // Count only each player's best N events (null: all of them).
  bestOf: number | null
}

export interface EventCourse {
  ghinCourseId?: number | null
  name: string
  tee: string
  rating: number
  slope: number
  par: number
  holes: CourseHole[]
}

// A player's handicap as it was when the event was set up, so standings never shift afterwards.
export interface EventPlayer {
  playerId: string
  name: string
  handicapIndex: number | null
  courseHandicap: number
  // Course handicap with the allowance applied: the strokes they actually get.
  playingHandicap: number
}

export interface EventTeam {
  id: string
  name: string
  playerIds: string[]
  code: string
}

export type EventStatus = 'setup' | 'live' | 'final'

export interface GolfEvent {
  id: string
  seasonId: string
  name: string
  date: string // YYYY-MM-DD
  course: EventCourse | null
  allowance: number // percent of course handicap, e.g. 85
  bestBalls: number // net balls that count per hole
  players: EventPlayer[]
  teams: EventTeam[]
  // scores[playerId][hole-1] = gross, null when not entered
  scores: Record<string, (number | null)[]>
  status: EventStatus
  updatedAt?: number
}
