import assert from "node:assert/strict"
import { describe, it } from "node:test"

import type { Events, PlayerSeries, StatSeries, Steps } from "@/lib/stat-series"

import { getStat } from "../stats"
import { binEdges, lineGraph, valueAt, type LineGraph } from "./lines"
import { applicableOptions, DEFAULT_OPTIONS, type LineOptions } from "./options"

const NO_STEPS: Steps = { match: [], step: [], total: [] }
const player = (parts: Events[], more: Partial<PlayerSeries> = {}): PlayerSeries => ({
  played: [0, 1],
  parts,
  eliminated: null,
  ...more,
})
const series = (
  a: PlayerSeries,
  lobby: StatSeries["lobby"] = [{ time: NO_STEPS }],
): StatSeries => ({
  matches: ["one", "two"],
  players: { a },
  lobby,
})

function graph(
  stat: string,
  data: StatSeries,
  change: Partial<LineOptions> = {},
  { time = [0, 30], distance = [0, 400], lobbySize = 2 } = {},
): LineGraph {
  const options = applicableOptions({ ...DEFAULT_OPTIONS.line, ...change }, getStat(stat), 1)
  return lineGraph({
    stat: getStat(stat),
    series: data,
    options,
    time: time as [number, number],
    distance: distance as [number, number],
    lobbySize,
  })
}
const ys = (g: LineGraph) => g.lines.get("a")!.points.map((point) => point.y)
const bins = { view: { time: "bins", distance: "bins", match: "bins" } } as const
const totals = { view: { time: "total", distance: "total", match: "total" } } as const

const MINUTE = 60_000

describe("binEdges", () => {
  it("starts at the range's start and cuts the last bin short", () => {
    assert.deepEqual(binEdges([10.5, 15], 2), [
      [10.5, 12.5],
      [12.5, 14.5],
      [14.5, 15],
    ])
  })
  it("fits exactly when it can", () => assert.equal(binEdges([0, 30], 5).length, 6))
  it("has one bin for an empty range", () => assert.deepEqual(binEdges([5, 5], 2), [[5, 5]]))
})

describe("bins", () => {
  // On the edges at 2 and 4 minutes, a ms before one, and at the very end.
  const elims = { match: [0, 0, 1, 0, 1], time: [0, 2, 4, 6, 6].map((m) => m * MINUTE) }
  elims.time[2] -= 1

  it("count an event on an edge once, in the bin it starts", () => {
    const g = graph("eliminations", series(player([elims])), bins, { time: [0, 6] })
    // 0:00 | 2:00 and 3:59.999 | both at 6:00, the end of the last bin
    assert.deepEqual(ys(g), [1, 2, 2])
  })
  it("start where a narrowed window does", () => {
    const late = { match: [0, 0, 0], time: [1, 2, 3].map((m) => m * MINUTE) }
    const g = graph(
      "eliminations",
      series(player([late])),
      { ...bins, minutes: 1 },
      { time: [1, 3] },
    )
    assert.deepEqual(ys(g), [1, 2])
    assert.deepEqual(g.bins, [
      [1, 2],
      [2, 3],
    ])
  })
  it("put distances on the same side of an edge", () => {
    const shots = { match: [0, 0, 0, 0], time: [1, 2, 3, 4], distance: [0, 4999, 5000, 10000] }
    const g = graph(
      "shotsTaken",
      series(player([shots])),
      { ...bins, axis: "distance" },
      { distance: [0, 100] },
    )
    assert.deepEqual(ys(g), [2, 2])
  })
  it("add up to the table's rounded damage", () => {
    // 0.4 five times: 2 in all, though each by itself rounds to nothing.
    const hits = {
      match: [0, 0, 0, 0, 0],
      time: [0, 2, 4, 6, 8].map((m) => m * MINUTE),
      amount: [0.4, 0.4, 0.4, 0.4, 0.4],
    }
    const values = ys(graph("damageDealt", series(player([hits])), bins)) as number[]
    assert.equal(
      values.reduce((sum, value) => sum + value, 0),
      2,
    )
  })
})

describe("running totals", () => {
  it("step at each event and end at the total", () => {
    const elims = { match: [0, 1], time: [90_500, 3 * MINUTE] }
    const g = graph("eliminations", series(player([elims])))
    assert.equal(g.shape, "steps")
    assert.deepEqual(g.lines.get("a")!.points, [
      { x: 0, y: 0 },
      { x: 90_500 / MINUTE, y: 1 },
      { x: 3, y: 2 },
      { x: 30, y: 2 },
    ])
  })
  it("round damage per match before adding, as the table does", () => {
    // 10.5 and 10.5 are 11 and 11 in the table, not 21.
    const hits = { match: [0, 1], time: [1000, 2000], amount: [10.5, 10.5] }
    assert.equal(ys(graph("damageDealt", series(player([hits])))).at(-1), 22)
  })
  it("order by distance when that's the axis", () => {
    const hits = { match: [0, 0], time: [1000, 2000], distance: [9000, 1000], amount: [5, 7] }
    const g = graph("damageDealt", series(player([hits])), { ...totals, axis: "distance" })
    assert.deepEqual(
      g.lines.get("a")!.points.map((p) => [p.x, p.y]),
      [
        [0, 0],
        [10, 7],
        [90, 12],
        [400, 12],
      ],
    )
  })
  it("divide by the matches for per match", () => {
    const elims = { match: [0, 0, 1], time: [1, 2, 3] }
    const g = graph("eliminations", series(player([elims])), { perMatch: true })
    assert.equal(ys(g).at(-1), 1.5)
  })
  it("mark an elimination only inside the window", () => {
    const out = series(player([{ match: [0], time: [1] }], { eliminated: 10 * MINUTE }))
    assert.equal(graph("eliminations", out).lines.get("a")!.eliminatedAt, 10)
    const early = graph("eliminations", out, {}, { time: [0, 9] })
    assert.equal(early.lines.get("a")!.eliminatedAt, null)
  })
})

describe("matches", () => {
  const elims = { match: [0, 0], time: [1, 2] }
  it("leave a gap for one the player wasn't in", () => {
    const data = series(player([elims], { played: [0] }))
    assert.deepEqual(ys(graph("eliminations", data, { axis: "match" })), [2, null])
  })
  it("show 0 for one they were in", () => {
    assert.deepEqual(ys(graph("eliminations", series(player([elims])), { axis: "match" })), [2, 0])
  })
  it("carry a running total over a gap", () => {
    const data = series(player([elims], { played: [0] }))
    assert.deepEqual(ys(graph("eliminations", data, { axis: "match", ...totals })), [2, 2])
  })
  it("draw nothing for a player who was in none of them", () => {
    const data = series(player([{ match: [], time: [] }], { played: [] }))
    for (const axis of ["time", "match"] as const) {
      assert.equal(graph("eliminations", data, { axis, ...totals }).lines.size, 0)
    }
  })
  it("ignore per match", () => {
    const g = graph("eliminations", series(player([elims])), { axis: "match", perMatch: true })
    assert.deepEqual(ys(g), [2, 0])
  })
})

describe("ratios", () => {
  const hits = { match: [0, 0], time: [0, 2 * MINUTE] }
  const attempts = { match: [0, 0, 0, 0], time: [0, 1, 2, 5].map((m) => m * MINUTE) }
  it("divide the two totals of each bin, with no value where there's nothing to divide by", () => {
    const g = graph("accuracy", series(player([hits, attempts])), {}, { time: [0, 8] })
    assert.deepEqual(ys(g), [50, 100, 0, null])
  })
  it("never run as a total", () => {
    assert.equal(graph("accuracy", series(player([hits, attempts])), totals).shape, "bins")
  })
  it("average as the lobby's combined ratio", () => {
    const step = (total: number): Steps => ({ match: [0], step: [0], total: [total] })
    const lobby = [{ time: step(30) }, { time: step(60) }]
    const g = graph("accuracy", series(player([hits, attempts]), lobby), bins)
    assert.equal(g.average[0].y, 50)
  })
})

describe("time alive", () => {
  const alive = {
    match: [0, 1],
    time: [0, 0],
    until: [3 * MINUTE, 5 * MINUTE],
  }
  it("climbs evenly and stops at each elimination", () => {
    const g = graph("timeAlive", series(player([alive])))
    const { points } = g.lines.get("a")!
    assert.equal(valueAt(points, g.shape, 1.5), 180)
    assert.equal(valueAt(points, g.shape, 4), 420)
    assert.equal(points.at(-1)!.y, 480)
  })
  it("is shared out between the bins it covers", () => {
    const g = graph("timeAlive", series(player([alive])), bins, { time: [0, 6] })
    assert.deepEqual(ys(g), [240, 180, 60])
  })
})

describe("lobby average", () => {
  const lobby = [{ time: { match: [0, 1, 1], step: [0, 12, 179], total: [4, 2, 6] } }]
  it("is the lobby's total shared by everyone in the table", () => {
    const g = graph("eliminations", series(player([{ match: [], time: [] }]), lobby))
    assert.equal(valueAt(g.average, "slopes", 1), 2)
    assert.equal(g.average.at(-1)!.y, 6)
  })
  it("uses the same bins as the players", () => {
    const g = graph("eliminations", series(player([{ match: [], time: [] }]), lobby), bins)
    assert.equal(g.average[0].y, 2)
    assert.equal(g.average[1].y, 1)
    assert.equal(g.average.at(-1)!.y, 3)
  })
  it("is 0 when the filters leave no one", () => {
    const none = series(player([{ match: [], time: [] }]))
    const g = graph("eliminations", none, {}, { lobbySize: 0 })
    assert.equal(g.average.at(-1)!.y, 0)
  })
  it("starts with a narrowed window", () => {
    const late = [{ time: { match: [0], step: [60], total: [8] } }]
    const g = graph(
      "eliminations",
      series(player([{ match: [], time: [] }]), late),
      {},
      {
        time: [10, 20],
      },
    )
    assert.deepEqual(g.average.slice(0, 2), [
      { x: 10, y: 0 },
      { x: 10 + 1 / 6, y: 4 },
    ])
  })
})
