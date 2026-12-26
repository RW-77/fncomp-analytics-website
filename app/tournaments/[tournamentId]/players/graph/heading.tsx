import { textWidth, wrapText } from "./measure"
import { COLORS, LABEL_SIZE, type Fonts } from "./theme"

// What's at the top of every saved image, and of the same thing on the page:
// the title, the subtitle, and how it's filtered.

const LINE_HEIGHT = 18 // of the subtitle
const SUBTITLE_SIZE = LABEL_SIZE + 0.5

export type HeadingLayout = {
  titleSize: number
  titles: string[]
  titleY: number
  lines: { text: string; strong: boolean }[]
  subtitleY: number
  end: number // the subtitle's last baseline
}

export function layOutHeading({
  title,
  subtitle,
  filtered,
  titleSize,
  margin,
  room,
  besideTitle = 0,
  fonts,
}: {
  title: string
  subtitle: string
  filtered: string | null
  titleSize: number
  margin: number
  room: number // how wide it can be
  besideTitle?: number // how much of that something else takes, on the title's line
  fonts: Fonts
}): HeadingLayout {
  const titles = wrapText(title, titleSize, 800, fonts.text, room - besideTitle)
  const wrap = (text: string, strong: boolean) =>
    wrapText(text, SUBTITLE_SIZE, strong ? 600 : 400, fonts.text, room).map((line) => ({
      text: line,
      strong,
    }))
  const lines = [...wrap(subtitle, false), ...(filtered ? wrap(filtered, true) : [])]
  const titleY = margin + titleSize * 0.82
  const subtitleY = titleY + (titles.length - 1) * titleSize * 1.12 + LABEL_SIZE + 11
  return {
    titleSize,
    titles,
    titleY,
    lines,
    subtitleY,
    end: subtitleY + (lines.length - 1) * LINE_HEIGHT,
  }
}

export function Heading({ layout, x, fonts }: { layout: HeadingLayout; x: number; fonts: Fonts }) {
  const { titleSize, titles, titleY, lines, subtitleY } = layout
  return (
    <>
      {titles.map((text, i) => (
        <text
          key={i}
          x={x}
          y={titleY + i * titleSize * 1.12}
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
          x={x}
          y={subtitleY + i * LINE_HEIGHT}
          fontFamily={fonts.text}
          fontSize={SUBTITLE_SIZE}
          fontWeight={strong ? 600 : 400}
          fill={strong ? COLORS.ink : COLORS.ink2}
        >
          {text}
        </text>
      ))}
    </>
  )
}

const SITE = "fnanalytics.gg"
const SITE_SIZE = 15
const LOGO_ROOM = 27

export const siteNameWidth = (fonts: Fonts) =>
  LOGO_ROOM + textWidth(SITE, SITE_SIZE, 700, fonts.text)

// The logo and the site's name, centered on y.
export function SiteName({ x, y, fonts }: { x: number; y: number; fonts: Fonts }) {
  return (
    <>
      <image href="/fnanalytics_logo.png" x={x - 3} y={y - 15} width={28} height={28} />
      <text
        x={x + LOGO_ROOM}
        y={y + 5}
        fontFamily={fonts.text}
        fontWeight={700}
        fontSize={SITE_SIZE}
        fill={COLORS.ink}
      >
        {SITE}
      </text>
    </>
  )
}
