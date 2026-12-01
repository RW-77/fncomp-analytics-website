import { timingSafeEqual } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { revalidateTag } from "next/cache"

// Called by the fnanalytics-etl pipeline after it writes to the database, so
// cached pages show the new data on their next visit:
//
//   POST /api/revalidate
//   Authorization: Bearer $REVALIDATE_SECRET
//   { "tags": ["tournaments", "tournament:<id>", "match:<matchId>"] }
//
// Tags in use: "tournaments" (the tournaments list, homepage, sitemap),
// "tournament:<id>" (a tournament's layout and tabs, its matches' numbers)
// and "match:<matchId>" (a match page's replay, its inventory).
//
// Each tag expires at once ({ expire: 0 }): the next visit waits for fresh
// data rather than seeing the stale copy first.

const MAX_TAGS = 128
const TAG = /^(tournaments|tournament:[A-Za-z0-9_-]{1,100}|match:[0-9a-f]{32})$/

function authorized(req: NextRequest): boolean {
  const secret = process.env.REVALIDATE_SECRET
  const header = req.headers.get("authorization")
  if (!secret || !header?.startsWith("Bearer ")) return false
  const given = Buffer.from(header.slice("Bearer ".length))
  const expected = Buffer.from(secret)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 })
  }
  const tags = (body as { tags?: unknown } | null)?.tags
  if (
    !Array.isArray(tags) ||
    tags.length === 0 ||
    tags.length > MAX_TAGS ||
    !tags.every((tag): tag is string => typeof tag === "string" && TAG.test(tag))
  ) {
    return NextResponse.json(
      {
        error: `tags must be 1-${MAX_TAGS} of "tournaments", "tournament:<id>", "match:<matchId>"`,
      },
      { status: 400 },
    )
  }

  const unique = [...new Set(tags)]
  for (const tag of unique) revalidateTag(tag, { expire: 0 })
  return NextResponse.json({ revalidated: unique })
}
