// Finds room for labels on a scatterplot: near what they name, off the dots
// and lines, and never over each other.

export type Box = { x: number; y: number; w: number; h: number }
type XY = { x: number; y: number }

export const touches = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

const sharedArea = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

const isInside = (box: Box, bounds: Box) =>
  box.x >= bounds.x + 2 &&
  box.y >= bounds.y + 2 &&
  box.x + box.w <= bounds.x + bounds.w - 2 &&
  box.y + box.h <= bounds.y + bounds.h - 2

// The first of the spots that touches nothing, or the first one if they all do.
export const firstClear = <T extends Box>(spots: T[], busy: Box[]): T =>
  spots.find((spot) => !busy.some((box) => touches(box, spot))) ?? spots[0]

// A line as a run of small boxes, so labels can keep off it.
export const alongLine = (from: XY, to: XY): Box[] =>
  Array.from({ length: 80 }, (_, i) => ({
    x: from.x + ((to.x - from.x) * i) / 79 - 7,
    y: from.y + ((to.y - from.y) * i) / 79 - 4,
    w: 14,
    h: 8,
  }))

// A dot to name, with the size of its name.
export type NamedDot = { x: number; y: number; r: number; w: number; h: number }

// The point of a label nearest to its dot. A label far enough from its dot gets
// a line to it.
export const nearestPoint = (label: Box, dot: XY): XY => ({
  x: Math.max(label.x, Math.min(label.x + label.w, dot.x)),
  y: Math.max(label.y, Math.min(label.y + label.h, dot.y)),
})
export function needsPointer(label: Box, dot: XY) {
  const near = nearestPoint(label, dot)
  return Math.hypot(near.x - dot.x, near.y - dot.y) > 14
}

// Whether the line from a dot to its label would run behind another label.
function pointerCrosses(dot: XY, label: Box, other: Box): boolean {
  if (!needsPointer(label, dot)) return false
  const near = nearestPoint(label, dot)
  let from = 0
  let to = 1
  for (const [start, length, low, high] of [
    [dot.x, near.x - dot.x, other.x, other.x + other.w],
    [dot.y, near.y - dot.y, other.y, other.y + other.h],
  ]) {
    if (length === 0) {
      if (start < low || start > high) return false
      continue
    }
    const a = (low - start) / length
    const b = (high - start) / length
    from = Math.max(from, Math.min(a, b))
    to = Math.min(to, Math.max(a, b))
  }
  return from < to
}

const DISTANCES = [0, 10, 22, 38, 58, 84, 116, 156, 200, 250, 310, 380, 460]
const ANGLES = [0, 45, 90, 135, 180, 225, 270, 315].map((degrees) => (degrees * Math.PI) / 180)

// Places every name, trying eight directions at growing distances from its dot
// and keeping the cheapest. Moving one can free a better spot for another, so
// it goes over them all until nothing moves.
export function placeNames(
  dots: NamedDot[],
  {
    bounds,
    avoid, // must not be covered: other labels, picked dots
    prefer, // better not covered: ordinary dots, lines
  }: { bounds: Box; avoid: Box[]; prefer: Box[] },
): Box[] {
  // What a spot costs before the other names come into it never changes.
  const spots = dots.map((dot) =>
    DISTANCES.flatMap((distance, ring) =>
      ANGLES.map((angle, i) => {
        const reach = dot.r + 5 + distance
        const box = {
          x: dot.x + Math.cos(angle) * (reach + dot.w / 2) - dot.w / 2,
          y: dot.y - Math.sin(angle) * (reach + dot.h / 2) - dot.h / 2,
          w: dot.w,
          h: dot.h,
        }
        let cost = ring * 26 + i * 1.5
        if (!isInside(box, bounds)) cost += 1e6
        for (const other of prefer) cost += sharedArea(box, other) * 1.4
        for (const other of avoid) cost += sharedArea(box, other) * 12
        return { box, cost }
      }),
    ),
  )

  const placed: (Box | undefined)[] = dots.map(() => undefined)
  for (let pass = 0; pass < 12; pass++) {
    let moved = false
    dots.forEach((dot, i) => {
      let best: Box | undefined
      let lowest = Infinity
      for (const { box, cost: base } of spots[i]) {
        if (base >= lowest) continue
        const roomy = { x: box.x - 6, y: box.y - 2, w: box.w + 12, h: box.h + 4 }
        let cost = base
        placed.forEach((other, j) => {
          if (!other || j === i) return
          cost += sharedArea(roomy, other) * 12
          if (pointerCrosses(dot, box, other) || pointerCrosses(dots[j], other, box)) cost += 3000
        })
        if (cost < lowest) {
          lowest = cost
          best = box
        }
      }
      if (best !== placed[i]) moved = true
      placed[i] = best
    })
    if (!moved) break
  }
  return placed as Box[]
}

// Where a line's own label goes: near its far end, with a corner to the line so
// the line never runs through it.
export function placeLineLabel(
  from: XY,
  to: XY,
  size: { w: number; h: number },
  { bounds, avoid, prefer }: { bounds: Box; avoid: Box[]; prefer: Box[] },
): Box {
  const rises = to.y <= from.y
  let best: Box | undefined
  let lowest = Infinity
  for (let along = 1; along > 0.3; along -= 0.03) {
    const x = from.x + (to.x - from.x) * along
    const y = from.y + (to.y - from.y) * along
    for (const above of [true, false]) {
      const box = {
        x: above === rises ? x - size.w - 2 : x + 2,
        y: above ? y - size.h - 4 : y + 4,
        ...size,
      }
      let cost = (1 - along) * 300
      if (!isInside(box, bounds)) cost += 1e6
      for (const other of avoid) cost += sharedArea(box, other) * 12
      for (const other of prefer) cost += sharedArea(box, other) * 1.4
      if (cost < lowest) {
        lowest = cost
        best = box
      }
    }
  }
  return best!
}
