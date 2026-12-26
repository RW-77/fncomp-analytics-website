import assert from "node:assert/strict"
import { test } from "node:test"

import type { PlayerRow } from "@/lib/types"

import type { Dataset } from "../graph/math"
import { getStat } from "../stats"
import { compareStat } from "./math"

const dataset = (key: string, values: (number | null)[], matches = 1): Dataset => ({
  rows: values.map((value, i) => ({ epicId: `p${i}`, player: `P${i}`, [key]: value }) as PlayerRow),
  matches,
})
const elims = getStat("eliminations")

test("the highest is best, first, and at 100%", () => {
  const cells = compareStat(dataset("eliminations", [9, 5, 1]), elims, ["p1", "p0", "p2"], false)
  assert.deepEqual(
    cells.map((cell) => [cell.value, cell.isBest, cell.rank, cell.percentile]),
    [
      [5, false, 2, 50],
      [9, true, 1, 100],
      [1, false, 3, 0],
    ],
  )
})

test("the lowest is, where lower is better", () => {
  const data = dataset("damageReceived", [900, 500, 100])
  const cells = compareStat(data, getStat("damageReceived"), ["p0", "p2"], false)
  assert.deepEqual(
    cells.map((cell) => [cell.isBest, cell.rank, cell.percentile]),
    [
      [false, 3, 0],
      [true, 1, 100],
    ],
  )
})

test("players level share a rank, and are all best", () => {
  const cells = compareStat(dataset("eliminations", [7, 7, 3, 2]), elims, ["p0", "p1", "p2"], false)
  assert.deepEqual(
    cells.map((cell) => [cell.isBest, cell.rank]),
    [
      [true, 1],
      [true, 1],
      [false, 3],
    ],
  )
})

test("best is among those compared, not everyone", () => {
  const cells = compareStat(dataset("eliminations", [9, 5, 1]), elims, ["p1", "p2"], false)
  assert.deepEqual(
    cells.map((cell) => cell.isBest),
    [true, false],
  )
})

test("nothing is best when the compared players are level", () => {
  const cells = compareStat(dataset("eliminations", [9, 5, 5]), elims, ["p1", "p2"], false)
  assert.ok(cells.every((cell) => !cell.isBest))
})

test("everyone level has no rank and sits at the median", () => {
  const cells = compareStat(
    dataset("buildsPlaced", [0, 0, 0]),
    getStat("buildsPlaced"),
    ["p0"],
    false,
  )
  assert.deepEqual(cells, [{ value: 0, isBest: false, rank: null, percentile: 50 }])
})

test("being rebooted is neither good nor bad, so none is best", () => {
  const cells = compareStat(dataset("rebooted", [2, 0]), getStat("rebooted"), ["p0", "p1"], false)
  assert.ok(cells.every((cell) => !cell.isBest))
})

test("a missing value is left out of everything", () => {
  const data = dataset("damageRatio", [1.5, null, 0.5])
  const cells = compareStat(data, getStat("damageRatio"), ["p0", "p1", "gone"], false)
  assert.equal(cells[0].rank, 1)
  assert.equal(cells[0].percentile, 100)
  for (const cell of cells.slice(1)) {
    assert.deepEqual(cell, { value: null, isBest: false, rank: null, percentile: null })
  }
})

test("per match divides totals and leaves the standing alone", () => {
  const data = dataset("eliminations", [9, 6], 3)
  const cells = compareStat(data, elims, ["p0", "p1"], true)
  assert.deepEqual(
    cells.map((cell) => [cell.value, cell.rank]),
    [
      [3, 1],
      [2, 2],
    ],
  )
})
