import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { getStat } from "../stats"
import { formatBar, formatTick, formatValue, leaderboardTitle, subtitle, type Scope } from "./text"

const damage = getStat("damageDealt")
const assists = getStat("assists")
const accuracy = getStat("accuracy")
const alive = getStat("timeAlive")

const scope: Scope = {
  tournament: "Trios Cash Cup Finals 2",
  region: "NAE",
  day: null,
  matches: ["m1", "m2", "m3", "m4", "m5", "m6"].map((id) => ({ id })),
}
const all = {
  matches: scope.matches.map((match) => match.id),
  distance: [0, 400] as [number, number],
  time: [0, 30] as [number, number],
}
const plain = (text: string | null) => text?.replaceAll("\u00a0", " ") ?? null

describe("subtitle", () => {
  it("has one line when nothing is narrowed", () => {
    assert.deepEqual(subtitle(scope, all, [damage]), {
      base: "Trios Cash Cup Finals 2, NAE, all 6 matches",
      filtered: null,
    })
  })
  it("says exactly how the numbers are narrowed", () => {
    const { base, filtered } = subtitle(
      scope,
      { matches: ["m3"], distance: [0, 50], time: [10, 30] },
      [damage],
    )
    assert.equal(base, "Trios Cash Cup Finals 2, NAE")
    assert.equal(plain(filtered), "Filtered: match 3 of 6, 0–50 m, minutes 10–30")
  })
  it("shortens runs of matches", () => {
    const matches = ["m1", "m2", "m3", "m5", "m6"]
    assert.equal(
      plain(subtitle(scope, { ...all, matches }, [damage]).filtered),
      "Filtered: matches 1–3, 5, 6 of 6",
    )
  })
  it("names the stats distance doesn't change", () => {
    const { filtered } = subtitle(scope, { ...all, distance: [0, 50] }, [damage, assists])
    assert.equal(plain(filtered), "Filtered: 0–50 m (distance doesn’t affect Assists)")
  })
  it("copes with no region, and says which day", () => {
    assert.equal(
      subtitle({ ...scope, region: null, day: 2 }, all, [damage]).base,
      "Trios Cash Cup Finals 2, day 2, all 6 matches",
    )
  })
})

describe("leaderboardTitle", () => {
  it("follows the ranks and the order", () => {
    assert.equal(leaderboardTitle(damage, [1, 10]), "Top 10 by DMG Dealt")
    assert.equal(
      leaderboardTitle(damage, [1, 5], { lowestFirst: true, perMatch: true }),
      "Bottom 5 by DMG Dealt per match",
    )
    assert.equal(leaderboardTitle(damage, [11, 20]), "DMG Dealt, ranks 11–20")
    assert.equal(
      leaderboardTitle(accuracy, [11, 20], { lowestFirst: true, perMatch: true }),
      "Accuracy, ranks 11–20 (lowest first)",
    )
  })
})

describe("numbers", () => {
  it("writes a per-match number with a decimal while it's small", () => {
    assert.equal(formatValue(damage, 744.83, true), "745")
    assert.equal(formatValue(damage, 3, true), "3.0")
    assert.equal(formatValue(accuracy, 52.44, true), "52.4%")
    assert.equal(formatValue(alive, 1300, true), "0h 22m")
    assert.equal(formatValue(damage, null), "–")
  })
  it("writes round axis numbers without spare decimals", () => {
    assert.equal(formatTick(accuracy, 40), "40%")
    assert.equal(formatTick(alive, 1800), "30m")
    assert.equal(formatTick(alive, 5400), "1.5h")
    assert.equal(formatTick(damage, 4000), "4,000")
  })
  it("writes the whole numbers a bar covers, not its edges", () => {
    assert.equal(formatBar(damage, { from: 1.5, to: 3.5, count: 1 }, true), "2–3")
    assert.equal(formatBar(damage, { from: 1.5, to: 2.5, count: 1 }, true), "2")
    assert.equal(formatBar(damage, { from: 0.25, to: 0.5, count: 1 }, false), "0.25–0.5")
  })
})
