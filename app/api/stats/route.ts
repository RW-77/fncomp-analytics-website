import { NextRequest, NextResponse } from "next/server"

import { computeFilteredStats } from "@/lib/stats"
import { parseStatsQuery, statsQueryString } from "@/lib/stats-query"
import { resolveStatsRequest } from "@/lib/stats-request"

// The players tab's stats for a filter combination (lib/stats-query.ts has
// the query format). The client calls it whenever a filter changes; the
// opening table comes with the page instead (getInitialPlayerStats).
export async function GET(req: NextRequest) {
  const query = parseStatsQuery(req.nextUrl.searchParams)
  if (typeof query === "string") return NextResponse.json({ error: query }, { status: 400 })
  const request = await resolveStatsRequest(req, query, statsQueryString)
  if (request instanceof NextResponse) return request

  // computeFilteredStats reads no matches as no match filter (every game in
  // the database), so no matches selected answers with no rows here.
  const rows =
    request.matches.length === 0
      ? []
      : await computeFilteredStats({
          selectedMatches: request.matches,
          weaponTypes: [], // no weapons filter on the tab: every weapon counts
          distanceRange: query.distance,
          timeRange: query.time,
        })
  return request.answer(rows)
}
