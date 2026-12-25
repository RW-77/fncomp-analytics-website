"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"

import { Button } from "@/components/ui/button"
import { CUMULATIVE_DAY, DaySelection, resolveDay, resolveRegion } from "@/lib/tournaments"
import type { SerializedEventWindow } from "@/lib/types"
import { cn } from "@/lib/utils"

const LEADERBOARD_TAB = { label: "Leaderboard", segment: "leaderboard" } as const
const BASE_TABS = [
  { label: "Players", segment: "players" },
  { label: "Matches", segment: "matches" },
] as const

// Each piece below reads ?region and ?day with useSearchParams, so it renders
// at request time inside its own <Suspense>. The fallback, in the
// prerendered shell, is the same piece for the default view (no params).
type Query = { region: string | undefined; day: string | undefined }
const NO_QUERY: Query = { region: undefined, day: undefined }

function useQuery(): Query {
  const searchParams = useSearchParams()
  return {
    region: searchParams.get("region") ?? undefined,
    day: searchParams.get("day") ?? undefined,
  }
}

// ---------------------------------------------------------------------------
// Tab navigation
// ---------------------------------------------------------------------------

type TabNavProps = { tournamentId: string; hasLeaderboard: boolean }

export function TournamentTabNav(props: TabNavProps) {
  return (
    <Suspense fallback={<TabNavView {...props} query={NO_QUERY} />}>
      <TabNavWithQuery {...props} />
    </Suspense>
  )
}

function TabNavWithQuery(props: TabNavProps) {
  return <TabNavView {...props} query={useQuery()} />
}

function TabNavView({
  tournamentId,
  hasLeaderboard,
  query: { region, day },
}: TabNavProps & { query: Query }) {
  const pathname = usePathname()

  const tabs = hasLeaderboard ? [LEADERBOARD_TAB, ...BASE_TABS] : BASE_TABS

  const tabParams = new URLSearchParams()
  if (region) tabParams.set("region", region)
  if (day) tabParams.set("day", day)
  const query = tabParams.toString() ? `?${tabParams.toString()}` : ""

  const currentSegment = pathname.split("/").at(-1)

  return (
    <nav
      aria-label="Tournament views"
      className="flex w-fit items-center gap-[3px] rounded-panel bg-panel p-[3px]"
    >
      {tabs.map(({ label, segment }) => {
        const isActive = currentSegment === segment
        return (
          <Link
            key={segment}
            href={`/tournaments/${tournamentId}/${segment}${query}`}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex h-[38px] items-center rounded-[4px] px-5 text-[14.5px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-white",
              isActive
                ? "bg-gold-tint font-semibold text-gold"
                : "font-medium text-ink-2 hover:bg-white/5 hover:text-ink",
            )}
          >
            {label}
          </Link>
        )
      })}
    </nav>
  )
}

// ---------------------------------------------------------------------------
// Region + Day toggles — compact, no section labels
// ---------------------------------------------------------------------------

type TogglesProps = {
  availableRegions: string[]
  regionToDays: Record<string, number[]>
  // Days across every window — used for region-less events (e.g. LAN Global
  // Championships), mirroring the leaderboard page's no-region fallback.
  allDays: number[]
}

export function RegionDayToggles(props: TogglesProps) {
  return (
    <Suspense fallback={<RegionDayTogglesView {...props} query={NO_QUERY} />}>
      <RegionDayTogglesWithQuery {...props} />
    </Suspense>
  )
}

function RegionDayTogglesWithQuery(props: TogglesProps) {
  return <RegionDayTogglesView {...props} query={useQuery()} />
}

function RegionDayTogglesView({
  availableRegions,
  regionToDays,
  allDays,
  query: { region: requestedRegion, day: requestedDay },
}: TogglesProps & { query: Query }) {
  const pathname = usePathname()

  const effectiveRegion = resolveRegion(requestedRegion, availableRegions)
  const availableDays = effectiveRegion ? (regionToDays[effectiveRegion] ?? []) : allDays
  const effectiveDay = resolveDay(requestedDay, availableDays)

  function buildUrl(region: string | null, day: DaySelection | null) {
    const params = new URLSearchParams()
    if (region) params.set("region", region)
    if (day !== null) params.set("day", String(day))
    const query = params.toString()
    return query ? `${pathname}?${query}` : pathname
  }

  const showRegionToggle = availableRegions.length > 1
  const showDayToggle = availableDays.length > 0

  if (!showRegionToggle && !showDayToggle) return null

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:ml-auto">
      {showRegionToggle && (
        <div className="flex flex-wrap gap-[5px]">
          {availableRegions.map((region) => {
            const isActive = region === effectiveRegion
            return (
              <Button asChild key={region} size="xs" variant={isActive ? "primary" : "quiet"}>
                <Link href={buildUrl(region, null)}>{region}</Link>
              </Button>
            )
          })}
        </div>
      )}

      {showRegionToggle && showDayToggle && <div className="h-4 w-px bg-edge" aria-hidden />}

      {showDayToggle && (
        <div className="flex flex-wrap gap-[5px]">
          {availableDays.map((day) => {
            const isActive = effectiveDay === day
            return (
              <Button asChild key={day} size="xs" variant={isActive ? "primary" : "quiet"}>
                <Link href={buildUrl(effectiveRegion, day)}>Day {day}</Link>
              </Button>
            )
          })}
          <Button asChild size="xs" variant={effectiveDay === CUMULATIVE_DAY ? "primary" : "quiet"}>
            <Link href={buildUrl(effectiveRegion, CUMULATIVE_DAY)}>All days</Link>
          </Button>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Match count and dates — reactive to region/day URL params
// ---------------------------------------------------------------------------

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
})

function formatDateRange(startTime: Date | null, endTime: Date | null) {
  if (!startTime && !endTime) return "Date unavailable"
  if (startTime && endTime) {
    const [from, to] = [dateFormatter.format(startTime), dateFormatter.format(endTime)]
    return from === to ? from : `${from} – ${to}`
  }
  return dateFormatter.format(startTime ?? endTime ?? new Date())
}

type MetaProps = { eventWindows: SerializedEventWindow[] }

export function TournamentMeta(props: MetaProps) {
  return (
    <Suspense fallback={<TournamentMetaView {...props} query={NO_QUERY} />}>
      <TournamentMetaWithQuery {...props} />
    </Suspense>
  )
}

function TournamentMetaWithQuery(props: MetaProps) {
  return <TournamentMetaView {...props} query={useQuery()} />
}

function TournamentMetaView({
  eventWindows,
  query: { region, day },
}: MetaProps & { query: Query }) {
  let filtered = region ? eventWindows.filter((ew) => ew.region_code === region) : eventWindows

  if (day && day !== CUMULATIVE_DAY) {
    const dayNum = Number(day)
    filtered = filtered.filter((ew) => ew.day_index === dayNum)
  }

  const totalMatches = filtered.reduce((sum, ew) => sum + ew.total_matches, 0)

  const startTimes = filtered
    .map((ew) => (ew.start_time ? new Date(ew.start_time) : null))
    .filter((d): d is Date => d !== null)
  const endTimes = filtered
    .map((ew) => (ew.end_time ? new Date(ew.end_time) : null))
    .filter((d): d is Date => d !== null)

  const startTime = startTimes.length
    ? new Date(Math.min(...startTimes.map((d) => d.getTime())))
    : null
  const endTime = endTimes.length ? new Date(Math.max(...endTimes.map((d) => d.getTime()))) : null

  return (
    <p className="font-title text-control text-ink-2">
      {totalMatches} {totalMatches === 1 ? "match" : "matches"},{" "}
      {formatDateRange(startTime, endTime)}
    </p>
  )
}
