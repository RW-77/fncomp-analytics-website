import { NextRequest, NextResponse } from "next/server"

import { getStatSeries } from "@/lib/series"
import { parseSeriesQuery, seriesQueryString } from "@/lib/series-query"
import { resolveStatsRequest } from "@/lib/stats-request"

// The events behind one stat for up to 10 players, and the lobby's totals, for
// a line graph. lib/series-query.ts has the query format and lib/stat-series.ts
// the answer's.
export async function GET(req: NextRequest) {
  const query = parseSeriesQuery(req.nextUrl.searchParams)
  if (typeof query === "string") return NextResponse.json({ error: query }, { status: 400 })
  const request = await resolveStatsRequest(req, query, seriesQueryString)
  if (request instanceof NextResponse) return request

  const { matches } = request
  if (matches.length === 0) {
    return NextResponse.json({ error: "Pick at least one match" }, { status: 400 })
  }
  return request.answer(await getStatSeries(query.stat, { ...query, matches }, query.players))
}
