import { NextRequest, NextResponse } from "next/server"
import { cacheLife, cacheTag } from "next/cache"

import { getMatchInventory, withItemImages } from "@/lib/replay/match-data"
import type { InventoryPayload } from "@/lib/replay/types"
import { getItemCatalog } from "@/lib/stats"

// Osirion match ids: 32 lowercase hex characters.
const MATCH_ID = /^[0-9a-f]{32}$/

// Cached under match:{id}, which the ETL revalidates when it (re)builds the
// match. A match with no inventory yet is retried within minutes.
async function getInventoryPayload(matchId: string): Promise<InventoryPayload | null> {
  "use cache"
  cacheTag(`match:${matchId}`)
  const inventory = await getMatchInventory(matchId)
  if (!inventory) {
    cacheLife("minutes")
    return null
  }
  cacheLife("max")
  return { ...inventory, itemInfo: withItemImages(await getItemCatalog(inventory.items)) }
}

// A match's inventory (inventory.json from the ETL) plus display info — name,
// category, rarity, ammo type and icon URL — for every item id in it, so the
// client only loads the icons this match uses. 404 when the match hasn't been
// processed for inventory yet.
export async function GET(req: NextRequest) {
  const matchId = req.nextUrl.searchParams.get("matchId")
  if (!matchId || !MATCH_ID.test(matchId)) {
    return NextResponse.json({ error: "Missing or invalid matchId" }, { status: 400 })
  }

  try {
    const payload = await getInventoryPayload(matchId)
    if (!payload) {
      return NextResponse.json({ error: "Inventory not found" }, { status: 404 })
    }
    // A reprocess can rewrite a match's inventory, so the CDN copy is kept
    // for an hour and refreshed in the background rather than kept for good.
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    })
  } catch (caught) {
    console.error(`Failed to load inventory for match ${matchId}`, caught)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
