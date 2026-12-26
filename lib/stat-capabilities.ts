import type { FilterCapabilities } from "@/lib/types"

/**
 * Stat type definitions with their filter capabilities.
 * Add new stat types here with their specific capabilities. The queries in
 * lib/stats.ts filter by them; the players table reads them to know which
 * columns a filter change affects, so this file stays free of server imports.
 */
export const STAT_CAPABILITIES = {
  eliminations: {
    supportsMatches: true,
    supportsWeaponTypes: true,
    supportsTimeRange: true,
    supportsDistanceRange: true,
  },
  damageDealt: {
    supportsMatches: true,
    supportsWeaponTypes: true,
    supportsTimeRange: true,
    supportsDistanceRange: true,
  },
  damageReceived: {
    supportsMatches: true,
    supportsWeaponTypes: true,
    supportsTimeRange: true,
    supportsDistanceRange: true,
  },
  shotsTaken: {
    supportsMatches: true,
    supportsWeaponTypes: false, // fire_weapon_events has weapon_id but not weapon_type
    supportsTimeRange: true,
    supportsDistanceRange: true,
  },
  damageContribution: {
    supportsMatches: true,
    supportsWeaponTypes: false, // fire_weapon_events has weapon_id but not weapon_type
    supportsTimeRange: true,
    supportsDistanceRange: false,
  },
  assists: {
    supportsMatches: true,
    supportsWeaponTypes: false, // assist_events has no weapon column
    supportsTimeRange: true,
    supportsDistanceRange: false,
  },
  shotAttempts: {
    supportsMatches: true,
    supportsWeaponTypes: false, // shot_attempt_events has weapon_id, not weapon_type
    supportsTimeRange: true,
    supportsDistanceRange: true, // shooter → target distance (null distances drop out of a range)
  },
  reboots: {
    supportsMatches: true,
    supportsWeaponTypes: false, // reboot_events has no weapon column
    supportsTimeRange: true,
    supportsDistanceRange: false,
  },
  revives: {
    supportsMatches: true,
    supportsWeaponTypes: false, // revive_events has no weapon column
    supportsTimeRange: true,
    supportsDistanceRange: false,
  },
  buildsPlaced: {
    supportsMatches: true,
    supportsWeaponTypes: false, // build_placed_events has no weapon column
    supportsTimeRange: true,
    supportsDistanceRange: false,
  },
  timeAlive: {
    supportsMatches: true,
    supportsWeaponTypes: false, // alive_intervals has no weapon column
    // Time range IS supported, but via interval clipping in getTimeAliveByPlayer
    // (not the single-field game_time_seconds filter in buildWhereClause).
    supportsTimeRange: false,
    supportsDistanceRange: false,
  },
} as const satisfies Record<string, FilterCapabilities>

type StatSource = keyof typeof STAT_CAPABILITIES

// The stat types each players-table column is computed from (see
// computeFilteredStats in lib/stats.ts). Ratios and accuracy combine two
// counts; rebooted/rebootedOthers and revived/revivedOthers are the two sides
// of one event table.
const COLUMN_SOURCES: Record<string, readonly StatSource[]> = {
  eliminations: ["eliminations"],
  damageDealt: ["damageDealt"],
  damageReceived: ["damageReceived"],
  damageRatio: ["damageDealt", "damageReceived"],
  shotsTaken: ["shotsTaken"],
  damageContribution: ["damageContribution"],
  assists: ["assists"],
  shotAttempts: ["shotAttempts"],
  accuracy: ["shotAttempts"],
  timeAlive: ["timeAlive"],
  buildsPlaced: ["buildsPlaced"],
  rebooted: ["reboots"],
  rebootedOthers: ["reboots"],
  revived: ["revives"],
  revivedOthers: ["revives"],
}

// The players-table columns the distance filter changes. (The time and
// matches filters change every stat column: timeAlive is time-filtered by
// clipping its intervals even though its supportsTimeRange is false.)
export const DISTANCE_COLUMNS: ReadonlySet<string> = new Set(
  Object.entries(COLUMN_SOURCES)
    .filter(([, sources]) => sources.some((s) => STAT_CAPABILITIES[s].supportsDistanceRange))
    .map(([column]) => column),
)

export const isStatColumn = (key: string) => Object.hasOwn(COLUMN_SOURCES, key)
