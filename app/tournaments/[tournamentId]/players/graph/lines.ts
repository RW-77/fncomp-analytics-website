import {
  DISTANCE_STEP_CM,
  TIME_STEP_MS,
  type Events,
  type StatSeries,
  type Steps,
} from "@/lib/stat-series"

import { isRatio, type PlayerStat } from "../stats"
import type { Range } from "./math"
import type { LineOptions } from "./options"

// The numbers behind a line graph. Like math.ts, nothing here draws anything.
//
// At any point a running total is what the table would show if the filter ended
// there, so a line ends on the table's number. A bin is the difference between
// two of those, so the bins add up to it too.

export type LinePoint = { x: number; y: number | null } // null where there's no value
export type Line = { points: LinePoint[]; eliminatedAt: number | null }

export type LineGraph = {
  // Minutes, meters, or a match's position among those selected.
  range: Range
  // How the points of a player's line join: "steps" jump at each event,
  // "slopes" climb evenly, and "bins" have one value for each part of the axis.
  shape: "steps" | "slopes" | "bins"
  bins: Range[] // the parts of the axis, for "bins"
  lines: Map<string, Line>
  average: LinePoint[] // the lobby's; never steps
}

// What the axis is measured in: units (a minute, a meter) per whole step kept
// in the data (a ms, a cm). Edges are worked out in these, as whole numbers, so
// an event on an edge always falls on the same side of it.
const PER_UNIT = { time: 60_000, distance: 100 }

// The table rounds each player's damage in each match before adding it up.
const roundAmount = Math.round

// Adds up a player's events in the order given, telling `each` how much the
// table's number grows with every one.
function accumulate(events: Events, order: number[], each: (event: number, more: number) => void) {
  if (!events.amount) {
    for (const i of order) each(i, 1)
    return
  }
  const sums: number[] = []
  for (const i of order) {
    const match = events.match[i]
    const before = sums[match] ?? 0
    sums[match] = before + events.amount[i]
    each(i, roundAmount(sums[match]) - roundAmount(before))
  }
}

const inOrder = (values: number[]) => values.map((_, i) => i).sort((a, b) => values[a] - values[b])

// Equal parts of the range from its start, the last one shorter if they don't
// fit exactly.
export function binEdges([from, to]: Range, size: number): Range[] {
  const count = Math.max(1, Math.ceil((to - from) / size - 1e-9))
  return Array.from({ length: count }, (_, i) => [
    from + i * size,
    Math.min(to, from + (i + 1) * size),
  ])
}

// A bin holds its start but not its end, except the last one.
const binOf = (value: number, from: number, size: number, count: number) =>
  Math.max(0, Math.min(count - 1, Math.floor((value - from) / size)))

export function lineGraph({
  stat,
  series,
  options,
  distance,
  time,
  lobbySize,
}: {
  stat: PlayerStat
  series: StatSeries
  options: LineOptions // the ones that apply (applicableOptions)
  distance: Range // the filters the series was made with
  time: Range
  lobbySize: number // everyone in the table
}): LineGraph {
  const everyone = Math.max(1, lobbySize) // narrow filters can leave no one
  const { axis } = options
  const cumulative = options.view[axis] === "total"
  const byMatch = axis === "match"
  const matchCount = series.matches.length
  const range: Range = byMatch ? [0, matchCount] : axis === "time" ? time : distance
  const size = byMatch ? 1 : axis === "time" ? options.minutes : options.meters
  const unit = byMatch ? 1 : PER_UNIT[axis]
  const bins = binEdges(range, size)
  // Per match doesn't apply to a ratio, or where each match has its own place.
  const scale = options.perMatch && !byMatch && !isRatio(stat) ? 1 / matchCount : 1
  const positions = (events: Events) =>
    byMatch ? events.match : axis === "time" ? events.time : (events.distance ?? [])
  const place = (value: number) => binOf(value, range[0] * unit, size * unit, bins.length)

  const eventBins = (events: Events | undefined): number[] => {
    const totals = bins.map(() => 0)
    if (!events) return totals
    if (events.until) {
      events.until.forEach((until, i) => {
        const from = events.time[i]
        if (byMatch) totals[events.match[i]] += (until - from) / 1000
        else {
          for (let bin = place(from); bin < bins.length && bins[bin][0] * unit < until; bin++) {
            const start = Math.max(from, bins[bin][0] * unit)
            totals[bin] += (Math.min(until, bins[bin][1] * unit) - start) / 1000
          }
        }
      })
      return totals
    }
    const at = positions(events)
    accumulate(events, inOrder(at), (i, more) => (totals[place(at[i])] += more))
    return totals
  }

  const lobbyStep = axis === "distance" ? DISTANCE_STEP_CM : TIME_STEP_MS
  const lobbySteps = series.lobby.map((totals): Steps | undefined =>
    axis === "distance" ? totals.distance : totals.time,
  )
  const lobbyBins = (steps: Steps | undefined): number[] => {
    const totals = bins.map(() => 0)
    steps?.total.forEach((total, i) => {
      totals[byMatch ? steps.match[i] : place(steps.step[i] * lobbyStep)] += total
    })
    return totals
  }

  // One value a bin, from the totals of each part of the stat.
  const values = ([top, bottom]: number[][], of: number): (number | null)[] =>
    top.map((total, i) => (bottom ? ratioOf(stat, total, bottom[i]) : (total * scale) / of))
  const middles = bins.map(([from, to]) => (byMatch ? from : (from + to) / 2))
  const perBin = (values: (number | null)[]): LinePoint[] =>
    values.map((y, i) => ({ x: middles[i], y }))

  const lines = new Map<string, Line>()
  // Someone who was in none of these matches has no line. One at 0 would say
  // they were there and did nothing.
  const present = Object.entries(series.players).filter(([, player]) => player.played.length > 0)
  if (!cumulative || byMatch) {
    for (const [id, player] of present) {
      let own = values(player.parts.map(eventBins), 1)
      if (cumulative) own = runningTotal(own)
      // A match they weren't in has no value, which isn't the same as 0.
      else if (byMatch) own = own.map((value, i) => (player.played.includes(i) ? value : null))
      lines.set(id, { points: perBin(own), eliminatedAt: null })
    }
    const lobby = values(
      series.lobby.map((_, i) => lobbyBins(lobbySteps[i])),
      everyone,
    )
    const average = perBin(cumulative ? runningTotal(lobby) : lobby)
    return { range, shape: "bins", bins, lines, average }
  }

  const [from, to] = range
  const isAliveTime = stat.kind === "duration"
  for (const [id, player] of present) {
    const [events] = player.parts
    const points = isAliveTime
      ? aliveLine(events, range, scale)
      : eventLine(events, positions(events), range, unit, scale)
    const last = axis === "time" && player.eliminated !== null ? player.eliminated / unit : null
    lines.set(id, {
      points,
      eliminatedAt: last !== null && last > from && last < to ? last : null,
    })
  }
  return {
    range,
    shape: isAliveTime ? "slopes" : "steps",
    bins: [],
    lines,
    average: lobbyLine(lobbySteps[0], lobbyStep, range, unit, scale / everyone),
  }
}

// The table's own rounding, so a ratio over everything is the table's number.
export function ratioOf(stat: PlayerStat, top: number, bottom: number): number | null {
  if (bottom <= 0) return null
  return stat.kind === "percent"
    ? Math.round((top / bottom) * 1000) / 10
    : Math.round((top / bottom) * 100) / 100
}

function runningTotal(values: (number | null)[]): number[] {
  let total = 0
  return values.map((value) => (total += value ?? 0))
}

// From 0 at the start of the range, a step at each event's exact place.
function eventLine(events: Events, at: number[], [from, to]: Range, unit: number, scale: number) {
  const points: LinePoint[] = [{ x: from, y: 0 }]
  let total = 0
  accumulate(events, inOrder(at), (i, more) => {
    total += more
    points.push({ x: at[i] / unit, y: total * scale })
  })
  points.push({ x: to, y: total * scale })
  return points
}

// Climbs while the player is alive, faster where several matches overlap.
function aliveLine(events: Events, [from, to]: Range, scale: number): LinePoint[] {
  const changes = [
    ...events.time.map((at) => ({ at, by: 1 })),
    ...(events.until ?? []).map((at) => ({ at, by: -1 })),
  ].sort((a, b) => a.at - b.at)
  const points: LinePoint[] = [{ x: from, y: 0 }]
  let alive = 0
  let total = 0
  let last = from * PER_UNIT.time
  for (const { at, by } of changes) {
    total += (alive * (at - last)) / 1000
    points.push({ x: at / PER_UNIT.time, y: total * scale })
    alive += by
    last = at
  }
  points.push({ x: to, y: total * scale })
  return points
}

// The lobby's total at the end of each of its steps.
function lobbyLine(
  steps: Steps | undefined,
  stepSize: number,
  [from, to]: Range,
  unit: number,
  scale: number,
): LinePoint[] {
  const size = stepSize / unit
  const first = Math.round(from / size)
  const totals = Array.from({ length: Math.max(1, Math.round((to - from) / size)) }, () => 0)
  steps?.total.forEach((total, i) => (totals[steps.step[i] - first] += total))
  return [
    { x: from, y: 0 },
    ...runningTotal(totals).map((total, i) => ({
      x: Math.min(to, from + (i + 1) * size),
      y: total * scale,
    })),
  ]
}

// A line's value at a place on the axis.
export function valueAt(points: LinePoint[], shape: LineGraph["shape"], x: number): number | null {
  if (shape === "bins") return points.find((point) => point.x === x)?.y ?? null
  // The last point at or before x.
  let low = 0
  let high = points.length - 1
  while (low < high) {
    const middle = (low + high + 1) >> 1
    if (points[middle].x <= x) low = middle
    else high = middle - 1
  }
  const before = points[low]
  const after = points[low + 1]
  if (shape === "steps" || !after || before.y === null || after.y === null) return before.y
  return before.y + ((after.y - before.y) * (x - before.x)) / (after.x - before.x || 1)
}
