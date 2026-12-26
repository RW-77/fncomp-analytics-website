import "server-only"

import { Prisma } from "@/generated/prisma/client"
import { prisma } from "@/lib/prisma"
import { STAT_CAPABILITIES } from "@/lib/stat-capabilities"
import {
  DISTANCE_STEP_CM,
  TIME_STEP_MS,
  type Events,
  type LobbyTotals,
  type PlayerSeries,
  type StatSeries,
  type Steps,
} from "@/lib/stat-series"

// The events behind the players table's numbers, for line graphs. What counts
// as an event has to match the table's queries in lib/stats.ts: change both.

type Source = {
  table: Prisma.Sql
  player: Prisma.Sql // the column with whose event it is
  amount?: Prisma.Sql // the column to add up; without one each row counts as one
  where?: Prisma.Sql
  // Several rows can be one event: a reboot has a row for each teammate who
  // helped.
  oncePerTimestamp?: boolean
  capability: keyof typeof STAT_CAPABILITIES
}

const { sql } = Prisma

const SOURCES = {
  eliminations: {
    table: sql`elimination_events`,
    player: sql`actor_id`,
    capability: "eliminations",
  },
  damageDealt: {
    table: sql`damage_dealt_events`,
    player: sql`actor_id`,
    amount: sql`damage_amount`,
    capability: "damageDealt",
  },
  damageReceived: {
    table: sql`damage_dealt_events`,
    player: sql`recipient_id`,
    amount: sql`damage_amount`,
    capability: "damageReceived",
  },
  shotsTaken: {
    table: sql`fire_weapon_events`,
    player: sql`actor_id`,
    where: sql`not harvest`,
    capability: "shotsTaken",
  },
  shotAttempts: {
    table: sql`shot_attempt_events`,
    player: sql`actor_id`,
    capability: "shotAttempts",
  },
  shotsHit: {
    table: sql`shot_attempt_events`,
    player: sql`actor_id`,
    where: sql`direct_hit`,
    capability: "shotAttempts",
  },
  damageContribution: {
    table: sql`damage_contribution_events`,
    player: sql`actor_id`,
    amount: sql`damage_amount`,
    capability: "damageContribution",
  },
  assists: { table: sql`assist_events`, player: sql`actor_id`, capability: "assists" },
  buildsPlaced: {
    table: sql`build_placed_events`,
    player: sql`builder_id`,
    capability: "buildsPlaced",
  },
  rebooted: {
    table: sql`reboot_events`,
    player: sql`rebooted_id`,
    oncePerTimestamp: true,
    capability: "reboots",
  },
  rebootedOthers: { table: sql`reboot_events`, player: sql`rebooter_id`, capability: "reboots" },
  revived: {
    table: sql`revive_events`,
    player: sql`revived_id`,
    oncePerTimestamp: true,
    capability: "revives",
  },
  revivedOthers: { table: sql`revive_events`, player: sql`reviver_id`, capability: "revives" },
} satisfies Record<string, Source>

type SourceName = keyof typeof SOURCES

// The totals each stat is made of. The rest are the one they're named after.
const RATIOS: Record<string, [SourceName, SourceName]> = {
  damageRatio: ["damageDealt", "damageReceived"],
  accuracy: ["shotsHit", "shotAttempts"],
}

export type SeriesFilters = {
  matches: string[] // in the order they were played
  distance: [number, number] // meters
  time: [number, number] // minutes
}

const hasDistance = (source: Source) => STAT_CAPABILITIES[source.capability].supportsDistanceRange

// The rows the table counts, as match_id, player, time, distance and amount.
function counted(source: Source, { matches, distance, time }: SeriesFilters): Prisma.Sql {
  const conditions = [
    sql`match_id = any(${matches})`,
    sql`game_time_seconds between ${time[0] * 60} and ${time[1] * 60}`,
    sql`${source.player} is not null`,
  ]
  if (hasDistance(source)) {
    conditions.push(sql`distance between ${distance[0] * 100} and ${distance[1] * 100}`)
  }
  if (source.where) conditions.push(source.where)
  const where = Prisma.join(conditions, " and ")
  if (source.oncePerTimestamp) {
    return sql`
      select match_id, ${source.player} as player, min(game_time_seconds) as time,
        null::float8 as distance, 1::float8 as amount
      from ${source.table} where ${where} group by match_id, ${source.player}, timestamp`
  }
  return sql`
    select match_id, ${source.player} as player, game_time_seconds as time,
      ${hasDistance(source) ? sql`distance` : sql`null::float8`} as distance,
      ${source.amount ?? sql`1::float8`} as amount
    from ${source.table} where ${where}`
}

type EventRow = { match_id: string; player: number; time: number; distance: number; amount: number }

// The picked players' events, exactly.
async function eventsOf(
  source: Source,
  filters: SeriesFilters,
  playerIds: number[], // match_players ids
): Promise<Map<number, Events>> {
  // The + 0 keeps Postgres off the index on the player, which leads to rows
  // spread over the whole table: builds took seconds that way. By match, they
  // take a tenth of one.
  const rows = await prisma.$queryRaw<EventRow[]>(sql`
    select match_id, player, time, distance, amount
    from (${counted(source, filters)}) as counted
    where player + 0 = any(${playerIds}::int[])
    order by time`)
  const position = new Map(filters.matches.map((id, i) => [id, i]))
  const events = new Map<number, Events>(playerIds.map((id) => [id, noEvents(source)]))
  for (const row of rows) {
    const of = events.get(row.player)!
    of.match.push(position.get(row.match_id)!)
    // Cut to whole ms and cm, never rounded up: that could carry an event over
    // the edge of a bin.
    of.time.push(Math.floor(row.time * 1000))
    of.distance?.push(Math.floor(row.distance))
    of.amount?.push(row.amount)
  }
  return events
}

const noEvents = (source: Source): Events => ({
  match: [],
  time: [],
  ...(hasDistance(source) && { distance: [] }),
  ...(source.amount && { amount: [] }),
})

// Everyone's events added up in steps of match time or distance.
async function lobbySteps(
  source: Source,
  filters: SeriesFilters,
  along: "time" | "distance",
): Promise<Steps> {
  const [value, [from, to], size] =
    along === "time"
      ? [sql`time`, filters.time.map((minutes) => minutes * 60), TIME_STEP_MS / 1000]
      : [sql`distance`, filters.distance.map((meters) => meters * 100), DISTANCE_STEP_CM]
  // An event right at the end of the range belongs to the last step.
  const last = Math.max(from / size, to / size - 1)
  const stepped = sql`
    select match_id, player, amount,
      least(floor(${value} / ${size}::float8), ${last}::float8)::int as step
    from (${counted(source, filters)}) as counted`
  // The table rounds amounts per player and match. So the running total of
  // each is rounded before they're added together, or the average would end a
  // little off the table's.
  const rows = await prisma.$queryRaw<{ match_id: string; step: number; total: number }[]>(
    source.amount
      ? sql`
        select match_id, step, sum(running - before)::float8 as total from (
          select match_id, step, running,
            lag(running, 1, 0::float8) over (partition by match_id, player order by step) as before
          from (
            select match_id, player, step,
              floor(sum(sum(amount)) over (partition by match_id, player order by step) + 0.5)
                as running
            from (${stepped}) as stepped group by match_id, player, step
          ) as per_player
        ) as steps group by 1, 2 order by 1, 2`
      : sql`
        select match_id, step, count(*)::float8 as total
        from (${stepped}) as stepped group by 1, 2 order by 1, 2`,
  )
  const position = new Map(filters.matches.map((id, i) => [id, i]))
  return {
    match: rows.map((row) => position.get(row.match_id)!),
    step: rows.map((row) => row.step),
    total: rows.map((row) => row.total),
  }
}

async function lobbyTotals(source: Source, filters: SeriesFilters): Promise<LobbyTotals> {
  const [time, distance] = await Promise.all([
    lobbySteps(source, filters, "time"),
    hasDistance(source) ? lobbySteps(source, filters, "distance") : undefined,
  ])
  return { time, ...(distance && { distance }) }
}

// Everyone's alive spans that reach into the time window, cut to it.
async function aliveSpans({ matches, time }: SeriesFilters) {
  const [from, to] = time.map((minutes) => minutes * 60)
  const rows = await prisma.alive_intervals.findMany({
    where: { match_id: { in: matches }, start_seconds: { lt: to }, end_seconds: { gt: from } },
    select: { match_id: true, player_id: true, start_seconds: true, end_seconds: true },
    orderBy: { start_seconds: "asc" },
  })
  const position = new Map(matches.map((id, i) => [id, i]))
  return rows.map((row) => ({
    match: position.get(row.match_id)!,
    player: row.player_id,
    from: Math.max(row.start_seconds, from) * 1000,
    to: Math.min(row.end_seconds, to) * 1000,
  }))
}

async function timeAlive(filters: SeriesFilters, playerIds: number[]) {
  const spans = await aliveSpans(filters)
  const events = new Map(
    playerIds.map((id): [number, Events] => {
      const own = spans.filter((span) => span.player === id)
      return [
        id,
        {
          match: own.map((span) => span.match),
          time: own.map((span) => span.from),
          until: own.map((span) => span.to),
        },
      ]
    }),
  )
  const totals = new Map<string, { match: number; step: number; total: number }>()
  for (const span of spans) {
    for (let step = Math.floor(span.from / TIME_STEP_MS); step * TIME_STEP_MS < span.to; step++) {
      const start = Math.max(span.from, step * TIME_STEP_MS)
      const end = Math.min(span.to, (step + 1) * TIME_STEP_MS)
      const key = `${span.match}:${step}`
      const entry = totals.get(key) ?? { match: span.match, step, total: 0 }
      entry.total += (end - start) / 1000
      totals.set(key, entry)
    }
  }
  const steps = [...totals.values()].sort((a, b) => a.match - b.match || a.step - b.step)
  const time: Steps = {
    match: steps.map((entry) => entry.match),
    step: steps.map((entry) => entry.step),
    total: steps.map((entry) => entry.total),
  }
  return { events, lobby: { time } }
}

// When each player's last time alive ended, in ms, or null for those still
// alive when the match did. Players can be rebooted, so an elimination by
// itself doesn't say.
async function eliminations(matchId: string): Promise<Map<number, number | null>> {
  const rows = await prisma.alive_intervals.groupBy({
    by: ["player_id"],
    where: { match_id: matchId },
    _max: { end_seconds: true },
  })
  const end = Math.max(...rows.map((row) => row._max.end_seconds ?? 0))
  return new Map(
    rows.map(({ player_id, _max: { end_seconds: last } }) => [
      player_id,
      last !== null && last < end ? Math.floor(last * 1000) : null,
    ]),
  )
}

export async function getStatSeries(
  stat: string,
  filters: SeriesFilters,
  epicIds: string[],
): Promise<StatSeries> {
  const { matches } = filters
  // One row per player per match.
  const matchPlayers = await prisma.match_players.findMany({
    where: { match_id: { in: matches }, epic_id: { in: epicIds } },
    select: { id: true, epic_id: true, match_id: true },
  })
  const playerIds = matchPlayers.map((row) => row.id)

  const partsOf = async () => {
    if (stat === "timeAlive") return [await timeAlive(filters, playerIds)]
    const names = RATIOS[stat] ?? [stat as SourceName]
    return Promise.all(
      names.map(async (name) => {
        const [events, lobby] = await Promise.all([
          eventsOf(SOURCES[name], filters, playerIds),
          lobbyTotals(SOURCES[name], filters),
        ])
        return { events, lobby }
      }),
    )
  }
  const [parts, eliminated] = await Promise.all([
    partsOf(),
    matches.length === 1 ? eliminations(matches[0]) : null,
  ])

  const players: Record<string, PlayerSeries> = {}
  for (const epicId of epicIds) {
    const own = matchPlayers.filter((row) => row.epic_id === epicId)
    players[epicId] = {
      played: own.map((row) => matches.indexOf(row.match_id)).sort((a, b) => a - b),
      parts: parts.map(({ events }) => mergeEvents(own.map((row) => events.get(row.id)!))),
      eliminated: own.length === 1 ? (eliminated?.get(own[0].id) ?? null) : null,
    }
  }
  return { matches, players, lobby: parts.map((part) => part.lobby) }
}

// A player's matches as one, back in order of time.
function mergeEvents(perMatch: Events[]): Events {
  if (perMatch.length === 0) return { match: [], time: [] }
  const all: Events = { match: [], time: [] }
  const columns = Object.keys(perMatch[0]) as (keyof Events)[]
  const time = perMatch.flatMap((events) => events.time)
  const order = time.map((_, i) => i).sort((a, b) => time[a] - time[b])
  for (const column of columns) {
    const values = perMatch.flatMap((events) => events[column]!)
    all[column] = order.map((i) => values[i])
  }
  return all
}
