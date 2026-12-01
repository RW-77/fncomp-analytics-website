"use client"

import { Suspense } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"

import { Button } from "@/components/ui/button"
import { CUMULATIVE_DAY, DaySelection, resolveDay, resolveRegion } from "@/lib/tournaments"
import type { SerializedEventWindow } from "@/lib/tournament-view"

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
// Tab navigation — rendered outside the header card as a primary nav bar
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

function TabNavView({ tournamentId, hasLeaderboard, query: { region, day } }: TabNavProps & { query: Query }) {
  const pathname = usePathname()

  const tabs = hasLeaderboard ? [LEADERBOARD_TAB, ...BASE_TABS] : BASE_TABS

  const tabParams = new URLSearchParams()
  if (region) tabParams.set("region", region)
  if (day) tabParams.set("day", day)
  const query = tabParams.toString() ? `?${tabParams.toString()}` : ""

  const currentSegment = pathname.split("/").at(-1)

  return (
    <nav className="mb-4 inline-flex items-center gap-1.5 rounded-xl bg-[var(--panel)] p-1.5">
      {tabs.map(({ label, segment }) => {
        const isActive = currentSegment === segment
        return (
          <Link
            key={segment}
            href={`/tournaments/${tournamentId}/${segment}${query}`}
            aria-current={isActive ? "page" : undefined}
            className={[
              "rounded-lg px-7 py-3 text-base transition-colors",
              isActive
                ? "bg-[var(--accent-gold)]/10 font-semibold text-[var(--accent-gold)] ring-1 ring-inset ring-[var(--accent-gold)]/60"
                : "font-medium text-slate-400 hover:bg-white/[0.05] hover:text-slate-200",
            ].join(" ")}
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
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
      {showRegionToggle && (
        <div className="flex flex-wrap gap-1.5">
          {availableRegions.map((region) => {
            const isActive = region === effectiveRegion
            return (
              <Button
                asChild
                key={region}
                variant={isActive ? "default" : "outline"}
                className={
                  isActive
                    ? "h-7 rounded-md bg-[var(--accent-gold)] px-3 text-xs font-semibold text-[var(--accent-gold-fg)] hover:bg-[var(--accent-gold-strong)]"
                    : "h-7 rounded-md px-3 text-xs font-medium text-slate-400 hover:bg-white/[0.06] hover:text-slate-200"
                }
              >
                <Link href={buildUrl(region, null)}>{region}</Link>
              </Button>
            )
          })}
        </div>
      )}

      {showRegionToggle && showDayToggle && (
        <div className="h-4 w-px bg-white/[0.08]" aria-hidden />
      )}

      {showDayToggle && (
        <div className="flex flex-wrap gap-1.5">
          {availableDays.map((day) => {
            const isActive = effectiveDay === day
            return (
              <Button
                asChild
                key={day}
                variant={isActive ? "default" : "outline"}
                className={
                  isActive
                    ? "h-7 rounded-md bg-[var(--accent-gold)] px-3 text-xs font-semibold text-[var(--accent-gold-fg)] hover:bg-[var(--accent-gold-strong)]"
                    : "h-7 rounded-md px-3 text-xs font-medium text-slate-400 hover:bg-white/[0.06] hover:text-slate-200"
                }
              >
                <Link href={buildUrl(effectiveRegion, day)}>Day {day}</Link>
              </Button>
            )
          })}
          <Button
            asChild
            variant={effectiveDay === CUMULATIVE_DAY ? "default" : "outline"}
            className={
              effectiveDay === CUMULATIVE_DAY
                ? "h-7 rounded-md bg-[var(--accent-gold)] px-3 text-xs font-semibold text-[var(--accent-gold-fg)] hover:bg-[var(--accent-gold-strong)]"
                : "h-7 rounded-md px-3 text-xs font-medium text-slate-400 hover:bg-white/[0.06] hover:text-slate-200"
            }
          >
            <Link href={buildUrl(effectiveRegion, CUMULATIVE_DAY)}>All days</Link>
          </Button>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Metadata line (match count + date range) — reactive to region/day URL params
// ---------------------------------------------------------------------------

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
})

function formatDateRange(startTime: Date | null, endTime: Date | null) {
  if (!startTime && !endTime) return "Date unavailable"
  if (startTime && endTime)
    return `${dateFormatter.format(startTime)} – ${dateFormatter.format(endTime)}`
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

function TournamentMetaView({ eventWindows, query: { region, day } }: MetaProps & { query: Query }) {

  let filtered = region
    ? eventWindows.filter((ew) => ew.region_code === region)
    : eventWindows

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
  const endTime = endTimes.length
    ? new Date(Math.max(...endTimes.map((d) => d.getTime())))
    : null

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-slate-400">
      <span>
        <span className="font-semibold text-slate-200 tabular-nums">{totalMatches}</span> matches
      </span>
      <span aria-hidden className="text-slate-600">
        ·
      </span>
      <span className="tabular-nums">{formatDateRange(startTime, endTime)}</span>
    </div>
  )
}
