// What GET /api/stats/series answers with: everything a line graph needs. The
// events are the ones the players table counts under the same filters, so the
// browser can add them up along match time, distance or match, in bins of any
// size, without asking again.
//
// Events are kept as columns, one entry per event in each, in order of time.
// That's about half the size of an object per event.
export type Events = {
  match: number[] // position in `matches`
  time: number[] // ms into the match
  distance?: number[] // cm; left out for a stat with no distances
  // How much each adds. Left out where every event counts as one. The table
  // rounds amounts per player and match, so a line has to as well.
  amount?: number[]
  // Time Alive has no events. These are the spans a player was alive, from
  // `time` until this.
  until?: number[]
}

// The whole lobby's total in each step of match time or distance.
export type Steps = { match: number[]; step: number[]; total: number[] }
export type LobbyTotals = { time: Steps; distance?: Steps }

// The finest a lobby average is drawn. Every bin size, and every filter's
// step, is a multiple of these.
export const TIME_STEP_MS = 10_000
export const DISTANCE_STEP_CM = 500

export type PlayerSeries = {
  played: number[] // the matches they were in, by position
  parts: Events[]
  // With one match selected: when they were eliminated for good, in ms, or
  // null if they were still alive when it ended.
  eliminated: number | null
}

// A stat that's one total has one part. A ratio has two: what's divided, and
// what it's divided by.
export type StatSeries = {
  matches: string[] // the selected ones, in the order they were played
  players: Record<string, PlayerSeries>
  lobby: LobbyTotals[] // one per part
}
