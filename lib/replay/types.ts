// Replay types shared by the server code that builds replay data and the
// browser code that plays it. Kept free of server imports (S3, Prisma) so
// browser code can import them.

import type { ReplayMapDefinition } from '@/lib/replay/map-projection'

export type MatchMetadata = {
  schema_version?: number
  match_id: string
  hz: number
  interval_seconds: number
  total_frames?: number
  total_chunks?: number
  duration_seconds?: number
  player_count?: number
  index_to_player?: Record<string, string>
  player_to_index?: Record<string, number>
  index_to_team?: Record<string, number>
  id_to_username?: Record<string, string>
  // The ETL's TIMELINE_VERSION when this timeline was built (absent before
  // v2). The engine adds it to chunk/zone/shot URLs, which are cached as
  // immutable, so a rebuilt timeline isn't served from a stale cache.
  timeline_version?: number
}

// A player's equipped cosmetic (outfit or pickaxe), as the metadata route
// returns it. imageUrl comes from imageUrl() in lib/images.ts; null when the
// cosmetic has no image in the catalog.
export type PlayerSkin = {
  cosmeticId: string
  name: string | null
  imageUrl: string | null
}

// One change in a player's inventory, as the ETL writes inventory.json:
// [t, slot, item, count, ammo?] puts items[item] in the slot (ammo = loaded
// magazine, omitted when 0); [t, slot, -1] empties it. t is replay seconds.
export type InventoryChange = [number, number, number, number?, number?]

export type MatchInventory = {
  schema_version: number
  match_id: string
  items: string[]                               // item ids, indexed by the changes
  players: Record<string, InventoryChange[]>    // player id -> changes in time order
}

// An inventory item for display (see getItemCatalog in lib/stats.ts for the
// categories). imageUrl comes from imageUrl(); null when the item has no image.
export type ItemInfo = {
  name: string | null
  category: string
  rarity: string | null
  ammo: string | null
  imageUrl: string | null
}

// What /api/replay/inventory returns: the match's inventory plus display info
// for every item id in it.
export type InventoryPayload = MatchInventory & { itemInfo: Record<string, ItemInfo> }

// Each player's eliminations, knocks and damage in a match, as event times in
// replay seconds (game_time_seconds: since bus launch), for totalling up to
// the replay's current time. These are the tables (and so the definitions)
// behind the leaderboard and players pages: eliminations of opponents (no
// self-eliminations), knocks of opponents (no self- or teammate knocks), and
// damage only on standing opponents (HIT_PLAYER: not knocked players, not
// teammates). Times are sorted; damage pairs are [t, amount].
export type PlayerEventTimes = {
  elims: number[]
  knocks: number[]
  dealt: [number, number][]
  taken: [number, number][]
}

// Everything a replay needs before it can start: the timeline metadata, the
// map, and what the panels show about each player and team. Small (a few
// KB), so it's loaded up front; the heavy files (movement chunks, shots,
// inventory, engagements) load in the browser.
export type ReplayPayload = {
  metadata: MatchMetadata
  mapDefinition: ReplayMapDefinition | null
  mapImageUrl: string | null            // see getMapAssets
  skins: Record<string, PlayerSkin>     // player id -> outfit; empty when the match has no loadout data
  pickaxes: Record<string, PlayerSkin>  // player id -> pickaxe cosmetic; likewise
  placements: Record<string, number>    // replay team id -> placement (1 = won); empty when not on the leaderboard
}
