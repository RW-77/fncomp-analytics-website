import assert from "node:assert/strict"
import { describe, it } from "node:test"

import type { PlayerRow } from "@/lib/types"

import { getStat } from "../stats"
import {
  axisRange,
  histogramBars,
  median,
  rankPlayers,
  ratioLineSpan,
  scatterPoints,
  shownRanks,
  statValue,
  trendLine,
  typedRanks,
  type Dataset,
} from "./math"

const row = (epicId: string, stats: Record<string, number | null>) =>
  ({ epicId, player: epicId, country: null, ...stats }) as PlayerRow

const elims = getStat("eliminations")
const damage = getStat("damageDealt")
const ratio = getStat("damageRatio")

const data: Dataset = {
  matches: 4,
  rows: [
    row("a", { eliminations: 8, damageDealt: 2000, damageRatio: 1.5 }),
    row("b", { eliminations: 2, damageDealt: 1000, damageRatio: null }),
    row("c", { eliminations: 8, damageDealt: 3000, damageRatio: 0 }),
    row("d", { eliminations: 0, damageDealt: 0, damageRatio: 0.5 }),
  ],
}

describe("statValue", () => {
  it("divides totals by matches, and leaves ratios alone", () => {
    assert.equal(statValue(data.rows[0], elims, data), 8)
    assert.equal(statValue(data.rows[0], elims, data, true), 2)
    assert.equal(statValue(data.rows[0], ratio, data, true), 1.5)
  })
  it("tells a missing value from a zero", () => {
    assert.equal(statValue(data.rows[1], ratio, data), null)
    assert.equal(statValue(data.rows[2], ratio, data), 0)
    assert.equal(statValue(undefined, elims, data), null)
  })
})

describe("median", () => {
  it("is the middle value, or halfway between the middle two", () => {
    assert.equal(median([9, 1, 5]), 5)
    assert.equal(median([10, 2, 4, 1]), 3)
  })
})

describe("histogramBars", () => {
  const counted = (values: number[], wanted: number) =>
    histogramBars(values, wanted).bars.reduce((sum, bar) => sum + bar.count, 0)

  it("counts every value once", () => {
    const values = Array.from({ length: 97 }, (_, i) => (i * 37.7) % 411)
    for (const wanted of [6, 10, 16]) {
      assert.equal(histogramBars(values, wanted).bars.length, wanted)
      assert.equal(counted(values, wanted), 97)
    }
  })
  it("gives whole numbers bars of equal, whole width", () => {
    const { bars, whole } = histogramBars([0, 0, 1, 3, 18], 10)
    assert.equal(whole, true)
    assert.ok(bars.every((bar) => bar.to - bar.from === 2))
    assert.deepEqual(
      bars.map((bar) => bar.count),
      [3, 1, 0, 0, 0, 0, 0, 0, 0, 1],
    )
  })
  it("puts a value on an edge in the bar above it, and the highest in the last", () => {
    const { bars } = histogramBars([0, 0.5, 1], 2)
    assert.deepEqual(
      bars.map((bar) => bar.count),
      [1, 2],
    )
  })
  it("copes with one value, everyone level, and nobody", () => {
    assert.equal(counted([5], 10), 1)
    assert.equal(counted([2.5, 2.5, 2.5], 10), 3)
    assert.deepEqual(histogramBars([], 10).bars, [])
  })
})

describe("rankPlayers", () => {
  const order = (options = {}, stat = elims) => rankPlayers(data, stat, options).map((p) => p.id)

  it("ranks either way, ties in the order of the rows", () => {
    assert.deepEqual(order(), ["a", "c", "b", "d"])
    assert.deepEqual(order({ lowestFirst: true }), ["d", "b", "a", "c"])
  })
  it("leaves out players with no value", () => {
    assert.deepEqual(order({}, ratio), ["a", "d", "c"])
  })
})

describe("shownRanks", () => {
  it("shows what's left of the range when there are fewer players", () => {
    assert.deepEqual(shownRanks([11, 20], 100), [11, 20])
    assert.deepEqual(shownRanks([11, 20], 15), [11, 15])
  })
  it("shows the last ranks when none of the range is left", () => {
    assert.deepEqual(shownRanks([41, 50], 30), [21, 30])
    assert.deepEqual(shownRanks([41, 50], 4), [1, 4])
  })
})

describe("typedRanks", () => {
  it("keeps the length when one end passes the other", () => {
    assert.deepEqual(typedRanks([11, 20], "from", 41, 100), [41, 50])
    assert.deepEqual(typedRanks([41, 50], "to", 20, 100), [11, 20])
    assert.deepEqual(typedRanks([11, 20], "to", 5, 100), [1, 5])
  })
  it("never covers more than 20, and what was typed wins", () => {
    assert.deepEqual(typedRanks([11, 20], "to", 60, 100), [41, 60])
    assert.deepEqual(typedRanks([41, 60], "from", 1, 100), [1, 20])
  })
  it("stays between 1 and the number of players", () => {
    assert.deepEqual(typedRanks([1, 10], "from", 0, 100), [1, 10])
    assert.deepEqual(typedRanks([1, 10], "to", 500, 100), [81, 100])
    assert.deepEqual(typedRanks([1, 10], "from", 97, 100), [97, 100])
  })
})

describe("trendLine", () => {
  // Anscombe's first set, whose fit is published: y = 3 + 0.5x, r = 0.816.
  const x = [10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5]
  const y = [8.04, 6.95, 7.58, 8.81, 8.33, 9.96, 7.24, 4.26, 10.84, 4.82, 5.68]
  const points = x.map((value, i) => ({ x: value, y: y[i] }))

  it("matches a published fit", () => {
    const fit = trendLine(points)!
    assert.ok(Math.abs(fit.slope - 0.5001) < 1e-4)
    assert.ok(Math.abs(fit.intercept - 3.0001) < 1e-4)
    assert.ok(Math.abs(fit.r - 0.81642) < 1e-5)
  })
  it("keeps r but not the line when the axes swap", () => {
    const fit = trendLine(points)!
    const swapped = trendLine(points.map((p) => ({ x: p.y, y: p.x })))!
    assert.ok(Math.abs(fit.r - swapped.r) < 1e-12)
    assert.notEqual(fit.slope.toFixed(3), swapped.slope.toFixed(3))
  })
  it("has a negative r when one falls as the other rises", () => {
    assert.ok(Math.abs(trendLine([1, 2, 3].map((v) => ({ x: v, y: -v })))!.r + 1) < 1e-12)
  })
  it("fits nothing to two players, or to a stat everyone is level on", () => {
    assert.equal(trendLine(points.slice(0, 2)), null)
    assert.equal(trendLine([1, 2, 3].map((v) => ({ x: v, y: 0 }))), null)
    assert.equal(trendLine([1, 2, 3].map((v) => ({ x: 0, y: v }))), null)
  })
})

describe("scatterPoints", () => {
  it("leaves out a player missing either stat", () => {
    assert.deepEqual(
      scatterPoints(data, elims, ratio, false).map((p) => p.id),
      ["a", "c", "d"],
    )
    assert.deepEqual(scatterPoints(data, elims, damage, true)[0], {
      id: "a",
      name: "a",
      x: 2,
      y: 500,
    })
  })
})

describe("axisRange", () => {
  it("covers the values, and barely goes below zero for counts", () => {
    const [low, high] = axisRange([0, 100])
    assert.ok(low < 0 && low > -3 && high > 100)
    assert.deepEqual(axisRange([5, 5]), [4, 6])
  })
})

describe("ratioLineSpan", () => {
  it("finds where the line enters and leaves", () => {
    assert.deepEqual(ratioLineSpan(1, [0, 10], [0, 5]), [0, 5])
    assert.deepEqual(ratioLineSpan(0.5, [0, 10], [2, 20]), [4, 10])
  })
  it("is null when the line never crosses the plot", () => {
    assert.equal(ratioLineSpan(2, [0, 20], [1000, 5000]), null)
  })
})
