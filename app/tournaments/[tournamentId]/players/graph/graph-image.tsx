import type { ReactNode, Ref } from "react"

import type { Box } from "./label-placement"
import { textWidth, wrapText } from "./measure"
import { AXIS_SIZE, COLORS, LABEL_SIZE, SIZES, type Fonts, type SizeName } from "./theme"

const SITE = "fnanalytics.gg"
const SITE_SIZE = 15
const LINE_HEIGHT = 18 // of the subtitle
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
  const titleSize = size === "wide" ? 26 : 22
  const titleHeight = titleSize * 1.12
  const subtitleSize = LABEL_SIZE + 0.5
  const noteSize = AXIS_SIZE + 0.5

  const siteWidth = 27 + textWidth(SITE, SITE_SIZE, 700, fonts.text)
  const titles = wrapText(title, titleSize, 800, fonts.text, room - siteWidth - 20)
  const lines = [
    ...wrapText(subtitle, subtitleSize, 400, fonts.text, room).map((text) => ({
      text,
      strong: false,
    })),
    ...(filtered
      ? wrapText(filtered, subtitleSize, 600, fonts.text, room).map((text) => ({
          text,
          strong: true,
        }))
      : []),
  ]
  const notes = note ? wrapText(note, noteSize, 400, fonts.text, room) : []

  const titleY = margin + titleSize * 0.82
  const subtitleY = titleY + (titles.length - 1) * titleHeight + LABEL_SIZE + 11
  const top = subtitleY + (lines.length - 1) * LINE_HEIGHT + 20
  const bottom = height - 16 - (notes.length > 0 ? notes.length * NOTE_HEIGHT + 8 : 0)
  const siteX = width - margin - siteWidth
  const siteY = titleY - titleSize * 0.34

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
      {titles.map((text, i) => (
        <text
          key={i}
          x={margin}
          y={titleY + i * titleHeight}
          fontFamily={fonts.text}
          fontWeight={800}
          fontSize={titleSize}
          fill={COLORS.ink}
        >
          {text}
        </text>
      ))}
      {lines.map(({ text, strong }, i) => (
        <text
          key={i}
          x={margin}
          y={subtitleY + i * LINE_HEIGHT}
          fontFamily={fonts.text}
          fontSize={subtitleSize}
          fontWeight={strong ? 600 : 400}
          fill={strong ? COLORS.ink : COLORS.ink2}
        >
          {text}
        </text>
      ))}
      <image href="/fnanalytics_logo.png" x={siteX - 3} y={siteY - 15} width={28} height={28} />
      <text
        x={siteX + 27}
        y={siteY + 5}
        fontFamily={fonts.text}
        fontWeight={700}
        fontSize={SITE_SIZE}
        fill={COLORS.ink}
      >
        {SITE}
      </text>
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
