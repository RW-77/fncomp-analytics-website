import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { alongLine, placeLineLabel, placeNames, touches, type Box } from "./label-placement"

const bounds: Box = { x: 0, y: 0, w: 900, h: 500 }
const inBounds = (b: Box) => b.x >= 0 && b.y >= 0 && b.x + b.w <= 900 && b.y + b.h <= 500

describe("placeNames", () => {
  // The most players a graph can name, bunched in a corner of the plot.
  const dots = Array.from({ length: 15 }, (_, i) => ({
    x: 620 + ((i * 53) % 260),
    y: 60 + ((i * 97) % 210),
    r: 7,
    w: 60 + ((i * 31) % 70),
    h: 19,
  }))
  const discs = dots.map((d) => ({ x: d.x - 9, y: d.y - 9, w: 18, h: 18 }))
  const names = placeNames(dots, { bounds, avoid: discs, prefer: [] })

  it("keeps 15 names inside, apart, and off the picked dots", () => {
    names.forEach((name, i) => {
      assert.ok(inBounds(name), `name ${i} is outside`)
      names.slice(i + 1).forEach((other) => assert.ok(!touches(name, other)))
      discs.forEach((disc) => assert.ok(!touches(name, disc)))
    })
  })
  it("puts a lone name right beside its dot", () => {
    const [name] = placeNames([{ x: 400, y: 250, r: 7, w: 80, h: 19 }], {
      bounds,
      avoid: [],
      prefer: [],
    })
    assert.deepEqual(name, { x: 412, y: 240.5, w: 80, h: 19 })
  })
})

describe("placeLineLabel", () => {
  it("stays inside and off its own line, whichever way it runs", () => {
    for (const [a, b] of [
      [450, 20],
      [20, 450],
      [250, 250],
    ]) {
      const from = { x: 20, y: a }
      const to = { x: 880, y: b }
      const label = placeLineLabel(from, to, { w: 70, h: 19 }, { bounds, avoid: [], prefer: [] })
      assert.ok(inBounds(label))
      // Within a couple of pixels of the line itself, rather than of its boxes.
      const thin = alongLine(from, to).map((s) => ({ x: s.x + 6, y: s.y + 3, w: 2, h: 2 }))
      assert.ok(!thin.some((dot) => touches(dot, label)))
    }
  })
})
