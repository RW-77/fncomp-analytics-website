import { cacheLife, cacheTag } from "next/cache"

import { prisma } from "@/lib/prisma"
import { getMatchCards, type MatchCardsData } from "@/lib/replay/match-cards"
import { computeFilteredStats, getMatches, getWeaponIds } from "@/lib/stats"
import { DISTANCE_RANGE, TIME_RANGE } from "@/lib/stats-query"
import {
  CUMULATIVE_DAY,
  DaySelection,
  compareTournamentRegions,
  getTournamentDisplayTitle,
  resolveDay,
  resolveRegion,
} from "@/lib/tournaments"
import type { PlayerRow } from "@/app/tournaments/[tournamentId]/columns"
import type { TeamPlayer } from "@/app/tournaments/[tournamentId]/leaderboard/columns"
import type { LeaderboardData } from "@/app/tournaments/[tournamentId]/leaderboard/leaderboard-client"

// ============================================================================
// Caching
// ============================================================================
//
// Everything here is cached with 'use cache' and tagged tournament:{id}; the
// ETL revalidates that tag (POST /api/revalidate) whenever it writes the
// tournament, so new data shows up at once. The cache lifetime is only the
// backstop for a missed revalidation: minutes while a tournament is live or
// upcoming, the longest there is once it's over.

// A tournament is over once every event window is processed and the last
// one ended more than a day ago (late leaderboard corrections land within it).
const FINISHED_AFTER_MS = 24 * 60 * 60 * 1000

function isFinished(windows: { status: string; end_time: Date | null }[]): boolean {
  const cutoff = Date.now() - FINISHED_AFTER_MS
  return windows.every((w) => w.status === "processed" && w.end_time !== null && w.end_time.getTime() < cutoff)
}

// ============================================================================
// Shell: what the tournament layout shows, from the route params alone
// ============================================================================

export type SerializedEventWindow = {
  event_window_id: string
  day_index: number | null
  total_matches: number
  start_time: string | null
  end_time: string | null
  region_code: string | null
}

export type TournamentShell = {
  tournamentId: string
  title: string
  finished: boolean
  hasLeaderboard: boolean
  eventWindows: SerializedEventWindow[]   // by start time, then day
  availableRegions: string[]              // in display order
  regionToDays: Record<string, number[]>
  allDays: number[]                       // across every region; for region-less events
}

// null when the tournament has no event windows (unknown, or not loaded yet).
export async function getTournamentShell(tournamentId: string): Promise<TournamentShell | null> {
  "use cache"
  cacheTag(`tournament:${tournamentId}`)

  const [tournament, windows] = await Promise.all([
    prisma.tournaments.findUnique({ where: { tournament_id: tournamentId } }),
    prisma.event_windows.findMany({
      where: { tournament_id: tournamentId },
      include: { events: true },
      orderBy: [{ start_time: "asc" }, { day_index: "asc" }],
    }),
  ])
  if (windows.length === 0) {
    cacheLife("minutes")
    return null
  }

  const finished = isFinished(windows)
  if (finished) cacheLife("max")
  else cacheLife("minutes")

  const hasLeaderboard =
    (await prisma.event_window_teams.findFirst({
      where: { event_window_id: { in: windows.map((w) => w.event_window_id) } },
      select: { id: true },
    })) !== null

  const sortedDays = (ws: typeof windows) =>
    [...new Set(ws.map((w) => w.day_index).filter((d): d is number => d !== null))].sort((a, b) => a - b)

  const availableRegions = [
    ...new Set(windows.map((w) => w.events?.region_code).filter((r): r is string => Boolean(r))),
  ].sort(compareTournamentRegions)

  const regionToDays: Record<string, number[]> = {}
  for (const region of availableRegions) {
    regionToDays[region] = sortedDays(windows.filter((w) => w.events?.region_code === region))
  }

  return {
    tournamentId,
    title: getTournamentDisplayTitle(tournament ?? { tournament_id: tournamentId, title: null }),
    finished,
    hasLeaderboard,
    eventWindows: windows.map((w) => ({
      event_window_id: w.event_window_id,
      day_index: w.day_index,
      total_matches: w.total_matches,
      start_time: w.start_time?.toISOString() ?? null,
      end_time: w.end_time?.toISOString() ?? null,
      region_code: w.events?.region_code ?? null,
    })),
    availableRegions,
    regionToDays,
    allDays: sortedDays(windows),
  }
}

// ============================================================================
// View: the ?region= and ?day= a tab shows
// ============================================================================

export type TournamentView = {
  shell: TournamentShell
  region: string | null        // null when no window has a region
  day: DaySelection | null     // null when the region has no numbered days
  eventWindowIds: string[]     // the windows the view covers
  canonical: boolean           // the request's params were exactly region and day
}

type QueryValue = string | string[] | undefined

// Resolves the requested ?region and ?day against what the tournament has:
// the requested region if it has one, else NAC, else the first; the requested
// day if the region has it, else all days. `canonical` is false when the
// request's params differ from those, and the tab should redirect to
// tournamentTabHref. null when the tournament doesn't exist.
export async function resolveTournamentView(
  tournamentId: string,
  region: QueryValue,
  day: QueryValue,
): Promise<TournamentView | null> {
  const shell = await getTournamentShell(tournamentId)
  if (!shell) return null

  const requestedRegion = typeof region === "string" ? region : undefined
  const requestedDay = typeof day === "string" ? day : undefined

  const effectiveRegion = resolveRegion(requestedRegion, shell.availableRegions)
  const windowsForRegion = effectiveRegion
    ? shell.eventWindows.filter((w) => w.region_code === effectiveRegion)
    : shell.eventWindows
  const effectiveDay = resolveDay(
    requestedDay,
    effectiveRegion ? (shell.regionToDays[effectiveRegion] ?? []) : shell.allDays,
  )

  const selected =
    effectiveDay === null || effectiveDay === CUMULATIVE_DAY
      ? windowsForRegion
      : windowsForRegion.filter((w) => w.day_index === effectiveDay)

  return {
    shell,
    region: effectiveRegion,
    day: effectiveDay,
    eventWindowIds: selected.map((w) => w.event_window_id),
    canonical:
      region === (effectiveRegion ?? undefined) &&
      day === (effectiveDay === null ? undefined : String(effectiveDay)),
  }
}

export type TournamentTab = "leaderboard" | "players" | "matches"

// A tab's URL for a region and day, as resolveTournamentView resolved them.
export function tournamentTabHref(
  tournamentId: string,
  tab: TournamentTab,
  { region, day }: { region: string | null; day: DaySelection | null },
): string {
  const params = new URLSearchParams()
  if (region) params.set("region", region)
  if (day !== null) params.set("day", String(day))
  const query = params.toString()
  return `/tournaments/${tournamentId}/${tab}${query ? `?${query}` : ""}`
}

// The view's region and day again, as the data functions below take them:
// they're cache keys, so they always get the resolved values, never the raw
// request's.
async function resolvedView(tournamentId: string, region: string | null, day: DaySelection | null) {
  return resolveTournamentView(tournamentId, region ?? undefined, day === null ? undefined : String(day))
}

// ============================================================================
// Tab data
// ============================================================================

export async function getLeaderboardData(
  tournamentId: string,
  region: string | null,
  day: DaySelection | null,
): Promise<LeaderboardData> {
  "use cache"
  cacheTag(`tournament:${tournamentId}`)
  const view = await resolvedView(tournamentId, region, day)
  if (view?.shell.finished) cacheLife("max")
  else cacheLife("minutes")
  return buildLeaderboardData(view?.eventWindowIds ?? [])
}

export type PlayerFilterOptions = {
  matches: { id: string; label: string }[]   // in start order, "Match 1" first
  weapons: { id: string; label: string }[]
}

// The players tab's filter choices for a view: its matches and weapon types.
export async function getPlayerFilterOptions(
  tournamentId: string,
  region: string | null,
  day: DaySelection | null,
): Promise<PlayerFilterOptions> {
  "use cache"
  cacheTag(`tournament:${tournamentId}`)
  const view = await resolvedView(tournamentId, region, day)
  if (view?.shell.finished) cacheLife("max")
  else cacheLife("minutes")
  const eventWindowIds = view?.eventWindowIds ?? []
  const [matches, weapons] = await Promise.all([getMatches(eventWindowIds), getWeaponIds(eventWindowIds)])
  return { matches, weapons }
}

export type InitialPlayerStats = PlayerFilterOptions & { rows: PlayerRow[] }

// The players tab's opening table: every match and weapon, the full distance
// and time ranges. Other filter combinations go through /api/stats, uncached
// here (the CDN caches each combination's response).
export async function getInitialPlayerStats(
  tournamentId: string,
  region: string | null,
  day: DaySelection | null,
): Promise<InitialPlayerStats> {
  "use cache"
  cacheTag(`tournament:${tournamentId}`)
  const view = await resolvedView(tournamentId, region, day)
  if (view?.shell.finished) cacheLife("max")
  else cacheLife("minutes")
  const { matches, weapons } = await getPlayerFilterOptions(tournamentId, region, day)
  const rows = await computeFilteredStats({
    selectedMatches: matches.map((m) => m.id),
    weaponTypes: weapons.map((w) => w.id),
    distanceRange: DISTANCE_RANGE,
    timeRange: TIME_RANGE,
  })
  return { matches, weapons, rows }
}

export async function getTournamentMatchCards(
  tournamentId: string,
  region: string | null,
  day: DaySelection | null,
): Promise<MatchCardsData> {
  "use cache"
  cacheTag(`tournament:${tournamentId}`)
  const view = await resolvedView(tournamentId, region, day)
  if (view?.shell.finished) cacheLife("max")
  else cacheLife("minutes")
  if (!view) return { cards: [], maps: {} }
  return getMatchCards({ tournamentId, regionCode: view.region, eventWindowIds: view.eventWindowIds })
}

// Per-team, per-match results for the selected windows. The client sums a prefix
// of each team's matches to render the standings "after match N". Matches are
// ordered globally by session end time — the shared-lobby game order — because
// game_number is a per-team ordinal that drifts when a team misses a game.
async function buildLeaderboardData(eventWindowIds: string[]): Promise<LeaderboardData> {
  if (eventWindowIds.length === 0) return { matchCount: 0, teams: [] }

  const [players, matchRows, flagPlayers, replayMatches] = await Promise.all([
    prisma.match_players.findMany({
      where: { matches: { event_window_id: { in: eventWindowIds } } },
      select: { epic_id: true, epic_username: true },
      distinct: ["epic_id"],
    }),
    prisma.event_window_team_matches.findMany({
      where: { event_window_id: { in: eventWindowIds } },
      select: {
        team_id: true,
        session_id: true,
        end_time: true,
        total_points: true,
        victory_royale: true,
        team_elims: true,
        placement: true,
      },
    }),
    prisma.event_window_players.findMany({
      where: { event_window_id: { in: eventWindowIds } },
      select: { epic_id: true, epic_username: true, flag_token: true },
    }),
    prisma.matches.findMany({
      where: { event_window_id: { in: eventWindowIds } },
      select: { match_id: true, session_id: true },
    }),
  ])

  // Sessions with a processed replay link to their match page.
  const matchIdBySession = new Map(replayMatches.map((m) => [m.session_id, m.match_id]))

  const nameByEpicId = new Map(players.map((p) => [p.epic_id, p.epic_username]))
  // Leaderboard names land minutes before a match is processed into
  // match_players (live events), so fall back to them before the raw id —
  // minus the event tag the leaderboard prefixes (e.g. "[FNCSGC26] XSET CURVE"),
  // which match_players names don't carry.
  for (const fp of flagPlayers) {
    if (fp.epic_username && !nameByEpicId.has(fp.epic_id)) {
      nameByEpicId.set(fp.epic_id, fp.epic_username.replace(/^\[[^\]]*\]\s*/, ""))
    }
  }
  // A player's flag is ~constant, so keep any non-null token across the windows.
  const flagByEpicId = new Map<string, string | null>()
  for (const fp of flagPlayers) {
    if (fp.flag_token != null || !flagByEpicId.has(fp.epic_id)) {
      flagByEpicId.set(fp.epic_id, fp.flag_token)
    }
  }
  // team_id is the canonical (sorted) roster key, so it groups a team across days.
  const teamName = (teamId: string) =>
    teamId
      .split(":")
      .map((id) => nameByEpicId.get(id) ?? id.slice(0, 8))
      .join(" & ")
  // Per-teammate identities (name + flag) for rendering flags next to names.
  const teamPlayers = (teamId: string): TeamPlayer[] =>
    teamId.split(":").map((id) => ({
      epicId: id,
      name: nameByEpicId.get(id) ?? id.slice(0, 8),
      flag: flagByEpicId.get(id) ?? null,
    }))

  // Global match order: distinct sessions, earliest end time first.
  const sessionEndTime = new Map<string, number>()
  for (const row of matchRows) {
    sessionEndTime.set(row.session_id, row.end_time.getTime())
  }
  const orderedSessions = [...sessionEndTime.entries()]
    .sort((a, b) => a[1] - b[1])
    .map(([sessionId]) => sessionId)
  const matchIndex = new Map(orderedSessions.map((sessionId, i) => [sessionId, i]))
  const matchCount = orderedSessions.length

  const teams = new Map<string, LeaderboardData["teams"][number]>()
  for (const row of matchRows) {
    let team = teams.get(row.team_id)
    if (!team) {
      team = {
        teamId: row.team_id,
        name: teamName(row.team_id),
        players: teamPlayers(row.team_id),
        perMatch: Array(matchCount).fill(null),
      }
      teams.set(row.team_id, team)
    }
    team.perMatch[matchIndex.get(row.session_id)!] = {
      points: row.total_points,
      win: row.victory_royale ? 1 : 0,
      kills: row.team_elims,
      placement: row.placement,
      matchId: matchIdBySession.get(row.session_id) ?? null,
    }
  }

  return { matchCount, teams: [...teams.values()] }
}
