import type { CSSProperties } from "react"

// How every graph looks. These are values rather than CSS classes because a
// graph is also saved as an image, where the page's stylesheet doesn't reach.

export const COLORS = {
  background: "#18181a", // --panel
  ink: "#f4f4f5",
  ink2: "#b9b9c0",
  grid: "#2a2a2e",
  axis: "#5b5b63",
  guide: "#8c8c95", // medians and ratio lines
  mark: "#85858f", // dots and bars that aren't a picked player
}

export const AXIS_SIZE = 12
export const LABEL_SIZE = 13

// The two families a graph is set in: names and titles, and numbers. They come
// from the page (use-graph-fonts.ts).
export type Fonts = { text: string; numbers: string }

export const tabular: CSSProperties = { fontVariantNumeric: "tabular-nums" }

// The image sizes, in the units graphs are drawn in. `scale` is the saved
// image's pixels per unit.
export const SIZES = {
  wide: { label: "Wide 16:9", width: 1120, height: 630, scale: 1920 / 1120 },
  square: { label: "Square", width: 720, height: 720, scale: 2 },
  tall: { label: "Tall 4:5", width: 640, height: 800, scale: 2 },
}
export type SizeName = keyof typeof SIZES
