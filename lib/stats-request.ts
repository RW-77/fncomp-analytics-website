import "server-only"

import { NextResponse, type NextRequest } from "next/server"

import type { StatsQuery } from "@/lib/stats-query"
import { getPlayerFilterOptions, resolveTournamentView } from "@/lib/tournament-view"

// What the routes for the players tab's numbers have in common. Each answer is
// computed fresh, not kept in the server cache; the CDN caches it by URL.
// revalidateTag doesn't purge these, so a live tournament's are kept for a
// minute and a finished one's for a day.
const CACHE_CONTROL = {
  finished: "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800",
  live: "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
}

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })

// Checks a parsed query against the tournament. Gives the matches it selects,
// in the order they were played, and how to answer, or the response to send
// instead.
export async function resolveStatsRequest<Q extends StatsQuery>(
  req: NextRequest,
  query: Q,
  normalize: (query: Q, allMatches: string[]) => string, // its one normal form
): Promise<{ matches: string[]; answer: (body: unknown) => NextResponse } | NextResponse> {
  // The region and day must be the view's resolved ones, as the tab sends
  // them, so a view has one set of URLs.
  const view = await resolveTournamentView(
    query.tournamentId,
    query.region ?? undefined,
    query.day === null ? undefined : String(query.day),
  )
  if (!view) return refuse("Tournament not found", 404)
  if (!view.canonical) return refuse("Region or day not in this tournament", 400)

  const options = await getPlayerFilterOptions(query.tournamentId, view.region, view.day)
  const allMatches = options.matches.map((m) => m.id)
  if (query.matches?.some((id) => !allMatches.includes(id))) {
    return refuse("Match not in this view", 400)
  }

  // Send a query that isn't in normal form (unsorted, or spelling out a
  // default) to the one that is, so the CDN caches each combination once.
  const normal = normalize(query, allMatches)
  if (normal !== req.nextUrl.searchParams.toString()) {
    return NextResponse.redirect(
      new URL(`${req.nextUrl.pathname}?${normal}`, req.nextUrl.origin),
      308,
    )
  }

  const cacheControl = view.shell.finished ? CACHE_CONTROL.finished : CACHE_CONTROL.live
  return {
    matches: allMatches.filter((id) => query.matches === null || query.matches.includes(id)),
    answer: (body) => NextResponse.json(body, { headers: { "Cache-Control": cacheControl } }),
  }
}
