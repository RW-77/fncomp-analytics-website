"use client"

import type { PlayerStat } from "../stats"
import { colorOf, type PickedPlayer } from "../use-picks"
import { shownRanks, type Dataset, type RankedPlayer } from "./math"
import { textWidth } from "./measure"
import type { HistogramOptions } from "./options"
import { EmptyGraph, type PlotProps } from "./svg"
import { formatValue } from "./text"
import { COLORS, LABEL_SIZE, tabular } from "./theme"

const GAP = 0.55 // the space where ranks are skipped, in rows

// A bar per player for a range of ranks. Picked players outside the range keep
// their true rank, above or below it across a gap.
export function Leaderboard({
  box,
  fonts,
  data,
  stat,
  options,
  ranked,
  players,
  onToggle,
}: PlotProps & {
  data: Dataset
  stat: PlayerStat
  options: HistogramOptions
  ranked: RankedPlayer[]
  players: PickedPlayer[]
  onToggle: (id: string) => void
}) {
  if (ranked.length === 0) {
    return (
      <EmptyGraph box={box} fonts={fonts}>
        No player has this stat under these filters.
      </EmptyGraph>
    )
  }
  const [first, last] = shownRanks(options.ranks, ranked.length)
  const picked = new Map(players.map((player) => [player.id, player]))
  const outside = ranked.filter((p) => picked.has(p.id) && (p.rank < first || p.rank > last))
  const above = outside.filter((p) => p.rank < first)
  const below = outside.filter((p) => p.rank > last)
  const lines: (RankedPlayer | null)[] = [
    ...above,
    ...(above.length > 0 ? [null] : []),
    ...ranked.slice(first - 1, last),
    ...(below.length > 0 ? [null] : []),
    ...below,
  ]

  const shown = lines.filter((line) => line !== null)
  const gaps = lines.length - shown.length
  const rowHeight = Math.min(44, (box.h - 8) / (shown.length + gaps * GAP))
  const size = Math.min(LABEL_SIZE, Math.max(9.5, rowHeight - 3))
  const format = (player: RankedPlayer) => formatValue(stat, player.value, options.perMatch)

  // Ranks and names take the room they need, and the bars share the rest.
  const rankWidth = textWidth(String(data.rows.length), size, 400, fonts.numbers) + 12
  const nameWidth = Math.max(...shown.map((p) => textWidth(p.name, size, 600, fonts.text)))
  const valueWidth = Math.max(...shown.map((p) => textWidth(format(p), size, 600, fonts.numbers)))
  const barLeft = box.x + rankWidth + nameWidth + 14
  const barRoom = box.x + box.w - barLeft - valueWidth - 10
  const highest = Math.max(...shown.map((p) => p.value), 1e-9)

  const tops: number[] = []
  let next = box.y + 4
  for (const line of lines) {
    tops.push(next)
    next += line ? rowHeight : rowHeight * GAP
  }

  return (
    <g fontSize={size}>
      {lines.map((player, i) => {
        const top = tops[i]
        if (!player) {
          const middle = top + (rowHeight * GAP) / 2
          return (
            <line
              key={`gap-${i}`}
              x1={box.x}
              x2={box.x + box.w}
              y1={middle}
              y2={middle}
              stroke={COLORS.axis}
              strokeDasharray="2 4"
            />
          )
        }
        const pick = picked.get(player.id)
        const baseline = top + rowHeight / 2 + size * 0.36
        const width = Math.max(1, (player.value / highest) * barRoom)
        return (
          <g key={player.id} onClick={() => onToggle(player.id)} style={{ cursor: "pointer" }}>
            <rect x={box.x} width={box.w} y={top} height={rowHeight} fill="transparent" />
            <text
              x={box.x + rankWidth - 12}
              y={baseline}
              textAnchor="end"
              fontFamily={fonts.numbers}
              fill={COLORS.ink2}
              style={tabular}
            >
              {player.rank}
            </text>
            <text
              x={box.x + rankWidth}
              y={baseline}
              fontFamily={fonts.text}
              fontWeight={600}
              fill={pick ? colorOf(pick) : COLORS.ink}
            >
              {player.name}
            </text>
            <rect
              x={barLeft}
              y={top + rowHeight * 0.16}
              width={width}
              height={rowHeight * 0.68}
              fill={pick ? colorOf(pick) : COLORS.mark}
              fillOpacity={pick ? 1 : 0.55}
            />
            <text
              x={barLeft + width + 8}
              y={baseline}
              fontFamily={fonts.numbers}
              fontWeight={600}
              fill={COLORS.ink}
              style={tabular}
            >
              {format(player)}
            </text>
          </g>
        )
      })}
    </g>
  )
}
