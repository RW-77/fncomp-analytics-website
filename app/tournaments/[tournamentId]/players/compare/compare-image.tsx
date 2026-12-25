import type { Ref } from "react"

import { Heading, SiteName } from "../graph/heading"
import { textWidth } from "../graph/measure"
import { formatValue } from "../graph/text"
import { COLORS, type Fonts } from "../graph/theme"
import type { PlayerStat } from "../stats"
import {
  EDGE,
  fitName,
  HEADER_HEIGHT,
  MARGIN,
  NOTE_HEIGHT,
  NOTE_SIZE,
  PLAYER_WIDTH,
  type CompareLayout,
  type CompareOptions,
} from "./compare-layout"
import type { Cell } from "./math"

export type ComparedPlayer = { id: string; name: string; color: string; flag?: string }
export type ComparedStat = { stat: PlayerStat; cells: Cell[] } // one cell per player

const BAR_WIDTH = PLAYER_WIDTH - 40
const BEST = "#e3c97e" // --accent-gold
const BEST_TEXT = "#f7e3a6"
const TRACK = "#36363c"

// The comparison itself, as one SVG: on the page, where the controls are laid
// over it, and again with its notes for the saved image, which has none.
export function CompareImage({
  layout,
  title,
  players,
  rows,
  options,
  notes,
  fonts,
  ref,
}: {
  layout: CompareLayout
  title: string
  players: ComparedPlayer[]
  rows: ComparedStat[]
  options: CompareOptions
  notes?: string[] // given for the saved image, which also gets room at the bottom
  fonts: Fonts
  ref?: Ref<SVGSVGElement>
}) {
  const { width, headerY, rowsY, rowHeight, end, playerX } = layout
  const room = notes ? (notes.length > 0 ? 34 + notes.length * NOTE_HEIGHT : 24) : 1
  const height = end + room
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${title}: ${players.map((player) => player.name).join(", ")}`}
      className="block"
    >
      <rect width={width} height={height} fill={COLORS.background} />
      <Heading layout={layout.heading} x={MARGIN} fonts={fonts} />
      <SiteName x={MARGIN} y={headerY + HEADER_HEIGHT / 2} fonts={fonts} />
      {players.map((player, i) => (
        <PlayerName
          key={player.id}
          player={player}
          center={playerX(i) + PLAYER_WIDTH / 2}
          y={headerY + HEADER_HEIGHT / 2}
          isColored={options.view === "bars"}
          fonts={fonts}
        />
      ))}
      <path d={`M${EDGE} ${rowsY - 0.5}H${width - EDGE}`} stroke={COLORS.axis} />

      {rows.map(({ stat, cells }, row) => {
        const y = rowsY + row * rowHeight
        return (
          <g key={stat.key}>
            <path d={`M${EDGE} ${y + rowHeight - 0.5}H${width - EDGE}`} stroke={COLORS.grid} />
            <text
              x={MARGIN}
              y={y + rowHeight / 2 + 5}
              fontFamily={fonts.text}
              fontSize={14.5}
              fontWeight={500}
              fill={COLORS.ink}
            >
              {stat.label}
            </text>
            {cells.map((cell, i) => (
              <Value
                key={players[i].id}
                cell={cell}
                text={formatValue(stat, cell.value, options.perMatch)}
                color={players[i].color}
                center={playerX(i) + PLAYER_WIDTH / 2}
                y={y}
                rowHeight={rowHeight}
                options={options}
                fonts={fonts}
              />
            ))}
          </g>
        )
      })}

      {notes?.map((text, i) => (
        <text
          key={i}
          x={MARGIN}
          y={end + 26 + i * NOTE_HEIGHT}
          fontFamily={fonts.text}
          fontSize={NOTE_SIZE}
          fill={COLORS.ink2}
        >
          {text}
        </text>
      ))}
    </svg>
  )
}

const FLAG_WIDTH = 22
const FLAG_ROOM = 30

// A player's flag and name, centered together.
function PlayerName({
  player,
  center,
  y,
  isColored,
  fonts,
}: {
  player: ComparedPlayer
  center: number
  y: number
  isColored: boolean
  fonts: Fonts
}) {
  const name = fitName(player.name, PLAYER_WIDTH - 56, fonts)
  const width = FLAG_ROOM + name.width
  const x = center - width / 2
  return (
    <>
      {player.flag && (
        <image href={player.flag} x={x} y={y - 8} width={FLAG_WIDTH} height={FLAG_WIDTH * 0.75} />
      )}
      <text
        x={x + FLAG_ROOM}
        y={y + 6}
        fontFamily={fonts.text}
        fontSize={name.size}
        fontWeight={700}
        fill={COLORS.ink}
      >
        {name.text}
      </text>
      {isColored && <rect x={x} y={y + 14} width={width} height={3} fill={player.color} />}
    </>
  )
}

function Value({
  cell,
  text,
  color,
  center,
  y,
  rowHeight,
  options,
  fonts,
}: {
  cell: Cell
  text: string
  color: string
  center: number
  y: number
  rowHeight: number
  options: CompareOptions
  fonts: Fonts
}) {
  const isBars = options.view === "bars"
  const isBest = options.best && cell.isBest
  const weight = isBest ? 700 : 600
  const middle = isBars ? y + 21 : y + rowHeight / 2 - (options.ranks ? 9 : 0)
  const markWidth = textWidth(text, 16.5, weight, fonts.text) + 22
  const barY = y + 41
  return (
    <>
      {isBest && (
        <rect
          x={center - markWidth / 2}
          y={middle - 14}
          width={markWidth}
          height={28}
          rx={4}
          fill={BEST}
          fillOpacity={0.22}
        />
      )}
      <text
        x={center}
        y={middle + 6}
        textAnchor="middle"
        fontFamily={fonts.text}
        fontSize={16.5}
        fontWeight={weight}
        fill={isBest ? BEST_TEXT : COLORS.ink}
      >
        {text}
      </text>
      {isBars && cell.percentile !== null && (
        <>
          <rect
            x={center - BAR_WIDTH / 2}
            y={barY}
            width={BAR_WIDTH}
            height={9}
            rx={2}
            fill={TRACK}
          />
          <rect
            x={center - BAR_WIDTH / 2}
            y={barY}
            width={(cell.percentile / 100) * BAR_WIDTH}
            height={9}
            rx={2}
            fill={color}
          />
          <path
            d={`M${center} ${barY - 4}v17`}
            stroke={COLORS.ink}
            strokeWidth={1.25}
            strokeDasharray="3 2"
          />
        </>
      )}
      {options.ranks && cell.rank !== null && (
        <text
          x={center}
          y={isBars ? y + rowHeight - 7 : middle + 28}
          textAnchor="middle"
          fontFamily={fonts.text}
          fontSize={12.5}
          fontWeight={500}
          fill={COLORS.ink2}
        >
          #{cell.rank}
        </text>
      )}
    </>
  )
}
