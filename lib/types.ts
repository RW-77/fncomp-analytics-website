export interface StatFilters {
  selectedMatches: string[],
  weaponTypes: string[],
  timeRange: [number, number],
  distanceRange: [number, number],
} 

/**
 * Filter capabilities for different stat types.
 * Each stat type can specify which filters it supports.
 */
export interface FilterCapabilities {
  supportsMatches: boolean;
  supportsWeaponTypes: boolean;
  supportsTimeRange: boolean;
  supportsDistanceRange: boolean;
} 

// One row of the players table (app/tournaments/[tournamentId]/columns.tsx),
// as computeFilteredStats builds it.
export type PlayerRow = {
  player: string
  epicId: string
  // Raw fnapi flag token (e.g. "GroupIdentity_GeoIdentity_mexico") or null; the
  // Flag component maps it to an icon. null renders no flag.
  country: string | null
  damageRatio: number | null
  accuracy: number | null
} & Record<string, number>

// One teammate's identity for rendering a flag next to their name.
export type TeamPlayer = {
  epicId: string
  name: string
  // Raw fnapi flag token (or null); the Flag component maps it to an icon.
  flag: string | null
}

type PerMatch = {
  points: number
  win: number
  kills: number
  placement: number | null
  matchId: string | null
} | null

// The leaderboard tab's data (getLeaderboardData in lib/tournament-view.ts).
export type LeaderboardData = {
  matchCount: number
  teams: {
    teamId: string
    name: string
    // Per-teammate identities (name + flag) for rendering flags next to names.
    players: TeamPlayer[]
    // Results aligned to the global match order; null where the team didn't play.
    perMatch: PerMatch[]
  }[]
}

// One of a tournament's event windows as the tournament layout gets it
// (getTournamentShell in lib/tournament-view.ts), dates as ISO strings.
export type SerializedEventWindow = {
  event_window_id: string
  day_index: number | null
  total_matches: number
  start_time: string | null
  end_time: string | null
  region_code: string | null
}

// The homepage stats demo's data (getStatsDemo in lib/home.ts): each leading
// player's elims, knocks, damage and damage contribution with when (and, except contribution, how far away) they
// happened, so the page filters them itself as the sliders move. Events are
// coarsened to keep the payload small (about 13 KB): when is in 30-second
// steps since the game began, and distance in 5 m steps, capped at 60 (300 m).
export type StatsDemoPlayer = {
  name: string
  elims: number[]          // flat [when, distance, when, distance, ...]
  knocks: number[]         // same as elims
  damage: number[]         // flat [when, distance, amount, ...], summed per step pair
  contribution: number[]   // flat [when, amount, ...], summed per step. Damage on
                           // players then eliminated; it has no distance, as on the players tab
}

export type StatsDemo = {
  title: string
  href: string        // the tournament's players tab, all days
  games: number
  players: StatsDemoPlayer[]
}
