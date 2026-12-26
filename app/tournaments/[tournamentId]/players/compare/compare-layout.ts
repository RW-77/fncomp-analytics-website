import { layOutHeading, type HeadingLayout } from "../graph/heading"
import { textWidth, wrapText } from "../graph/measure"
import { AXIS_SIZE, type Fonts } from "../graph/theme"

// Where everything in a comparison goes. The drawing and the controls laid
// over it both read this, so they can't come apart.

export const EDGE = 16 // from the side to the grid's lines
export const MARGIN = 28 // from the side to text, as on the graphs
export const STAT_WIDTH = 200
export const PLAYER_WIDTH = 188
export const HEADER_HEIGHT = 58
export const NOTE_SIZE = AXIS_SIZE + 0.5
export const NOTE_HEIGHT = 17

export type CompareOptions = {
  view: "table" | "bars"
  perMatch: boolean
  best: boolean // mark the best in each row
  ranks: boolean
}

export type CompareLayout = {
  width: number
  heading: HeadingLayout
  headerY: number // the top of the players' row
  rowsY: number // the top of the first stat
  rowHeight: number
  end: number // the bottom of the last stat
  playerX: (index: number) => number // the left of a player's column
}

export function layOutComparison({
  title,
  subtitle,
  filtered,
  players,
  stats,
  options,
  fonts,
}: {
  title: string
  subtitle: string
  filtered: string | null
  players: number
  stats: number
  options: CompareOptions
  fonts: Fonts
}): CompareLayout {
  const width = EDGE * 2 + STAT_WIDTH + PLAYER_WIDTH * players
  const heading = layOutHeading({
    title,
    subtitle,
    filtered,
    titleSize: 26,
    margin: MARGIN,
    room: width - MARGIN * 2,
    fonts,
  })
  const headerY = heading.end + 16
  const rowsY = headerY + HEADER_HEIGHT
  const isBars = options.view === "bars"
  const rowHeight = (isBars ? 62 : 48) + (options.ranks ? (isBars ? 15 : 12) : 0)
  return {
    width,
    heading,
    headerY,
    rowsY,
    rowHeight,
    end: rowsY + stats * rowHeight,
    playerX: (index) => EDGE + STAT_WIDTH + PLAYER_WIDTH * index,
  }
}

export const wrapNote = (note: string, width: number, fonts: Fonts) =>
  note ? wrapText(note, NOTE_SIZE, 400, fonts.text, width - MARGIN * 2) : []

// A name at the size that fits its column. A long one gets smaller before it
// gets cut.
export function fitName(name: string, room: number, fonts: Fonts) {
  const widthAt = (text: string, size: number) => textWidth(text, size, 700, fonts.text)
  let size = 17.5
  while (size > 12.5 && widthAt(name, size) > room) size -= 0.5
  let text = name
  const letters = [...name]
  while (letters.length > 1 && widthAt(text, size) > room) {
    letters.pop()
    text = `${letters.join("").trimEnd()}…`
  }
  return { text, size, width: widthAt(text, size) }
}
