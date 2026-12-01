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
