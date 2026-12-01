import { NextRequest, NextResponse } from "next/server"

import { computeFilteredStats } from "@/lib/stats"
import { parseStatsQuery, statsQueryString } from "@/lib/stats-query"
import { getPlayerFilterOptions, resolveTournamentView } from "@/lib/tournament-view"

// The players tab's stats for a filter combination (lib/stats-query.ts has
// the query format). The client calls it whenever a filter changes; the
// opening table comes with the page instead (getInitialPlayerStats).
//
// Each combination is computed fresh, not kept in the server cache; the CDN
// caches the response by URL. revalidateTag doesn't purge these, so a live
// tournament's are kept for a minute and a finished one's for a day.
const CACHE_CONTROL = {
  finished: "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800",
  live: "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
}

export async function GET(req: NextRequest) {
  const query = parseStatsQuery(req.nextUrl.searchParams)
  if (typeof query === "string") {
    return NextResponse.json({ error: query }, { status: 400 })
  }

  // The region and day must be the view's resolved ones, as the tab sends
  // them, so a view has one set of URLs.
  const view = await resolveTournamentView(
    query.tournamentId,
    query.region ?? undefined,
    query.day === null ? undefined : String(query.day),
  )
  if (!view) return NextResponse.json({ error: "Tournament not found" }, { status: 404 })
  if (!view.canonical)
    return NextResponse.json({ error: "Region or day not in this tournament" }, { status: 400 })

  const { matches } = await getPlayerFilterOptions(query.tournamentId, view.region, view.day)
  const allMatches = matches.map((m) => m.id)
  if (query.matches?.some((id) => !allMatches.includes(id))) {
    return NextResponse.json({ error: "Match not in this view" }, { status: 400 })
  }

  // Send a query that isn't in normal form (unsorted, or spelling out a
  // default) to the one that is, so the CDN caches each combination once.
  const normal = statsQueryString(query, allMatches)
  if (normal !== req.nextUrl.searchParams.toString()) {
    return NextResponse.redirect(
      new URL(`${req.nextUrl.pathname}?${normal}`, req.nextUrl.origin),
      308,
    )
  }

  // computeFilteredStats reads no matches as no match filter (every game in
  // the database), so no matches selected answers with no rows here.
  const selectedMatches = query.matches ?? allMatches
  const rows =
    selectedMatches.length === 0
      ? []
      : await computeFilteredStats({
          selectedMatches,
          weaponTypes: [], // no weapons filter on the tab: every weapon counts
          distanceRange: query.distance,
          timeRange: query.time,
        })
  return NextResponse.json(rows, {
    headers: { "Cache-Control": view.shell.finished ? CACHE_CONTROL.finished : CACHE_CONTROL.live },
  })
}
