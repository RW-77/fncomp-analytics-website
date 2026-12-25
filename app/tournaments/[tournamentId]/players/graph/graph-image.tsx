import type { ReactNode, Ref } from "react"

import { Heading, layOutHeading, SiteName, siteNameWidth } from "./heading"
import type { Box } from "./label-placement"
import { wrapText } from "./measure"
import { AXIS_SIZE, COLORS, SIZES, type Fonts, type SizeName } from "./theme"

const NOTE_HEIGHT = 16

// The whole picture, on the page and saved: title, subtitle, how it's
// filtered, the site's name, the graph (children, given the room left for it),
// and any notes.
export function GraphImage({
  size,
  title,
  subtitle,
  filtered,
  note,
  fonts,
  ref,
  children,
}: {
  size: SizeName
  title: string
  subtitle: string
  filtered: string | null
  note: string
  fonts: Fonts
  ref: Ref<SVGSVGElement>
  children: (box: Box) => ReactNode
}) {
  const { width, height } = SIZES[size]
  const margin = size === "wide" ? 28 : 24
  const room = width - margin * 2
  const noteSize = AXIS_SIZE + 0.5
  const siteWidth = siteNameWidth(fonts)
  const heading = layOutHeading({
    title,
    subtitle,
    filtered,
    titleSize: size === "wide" ? 26 : 22,
    margin,
    room,
    besideTitle: siteWidth + 20,
    fonts,
  })
  const notes = note ? wrapText(note, noteSize, 400, fonts.text, room) : []
  const top = heading.end + 20
  const bottom = height - 16 - (notes.length > 0 ? notes.length * NOTE_HEIGHT + 8 : 0)

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
      className="block h-auto w-full"
      style={{ maxWidth: width }}
    >
      <rect width={width} height={height} fill={COLORS.background} />
      <Heading layout={heading} x={margin} fonts={fonts} />
      <SiteName
        x={width - margin - siteWidth}
        y={heading.titleY - heading.titleSize * 0.34}
        fonts={fonts}
      />
      {children({ x: margin, y: top, w: room, h: bottom - top })}
      {notes.map((text, i) => (
        <text
          key={i}
          x={margin}
          y={height - 16 - (notes.length - 1 - i) * NOTE_HEIGHT}
          fontFamily={fonts.text}
          fontSize={noteSize}
          fill={COLORS.ink2}
        >
          {text}
        </text>
      ))}
    </svg>
  )
}
