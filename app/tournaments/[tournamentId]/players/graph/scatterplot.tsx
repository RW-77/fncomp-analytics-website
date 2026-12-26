"use client"

import { memo, useId, useMemo, useState } from "react"
import { scaleLinear } from "d3-scale"

import type { PlayerStat } from "../stats"
import { colorOf, type PickedPlayer } from "../use-picks"
import {
  alongLine,
  firstClear,
  needsPointer,
  nearestPoint,
  placeLineLabel,
  placeNames,
  type Box,
} from "./label-placement"
import { axisRange, median, RATIO_LINES, ratioLineSpan, trendLine, type Point } from "./math"
import { textWidth } from "./measure"
import type { ScatterOptions } from "./options"
import { AxisName, axisTicks, EmptyGraph, HoverCard, XAxis, YGrid, type PlotProps } from "./svg"
import { formatTick, formatValue, valueName } from "./text"
import { AXIS_SIZE, COLORS, LABEL_SIZE, type Fonts } from "./theme"

type Props = PlotProps & {
  points: Point[]
  xStat: PlayerStat
  yStat: PlayerStat
  options: ScatterOptions
  players: PickedPlayer[]
  onToggle: (id: string) => void
}

const GUIDE_SIZE = AXIS_SIZE + 0.5

// A dot per player, one stat against another.
export function Scatterplot(props: Props) {
  const { box, fonts, points, xStat, yStat, options, onToggle } = props
  const [hovered, setHovered] = useState<string | null>(null)
  const scales = useMemo(() => (points.length > 0 ? scalesFor(box, points) : null), [box, points])
  if (!scales) {
    return (
      <EmptyGraph box={box} fonts={fonts}>
        No player has both stats under these filters.
      </EmptyGraph>
    )
  }
  const { plot, x, y } = scales
  const point = hovered === null ? undefined : points.find((p) => p.id === hovered)
  return (
    <g>
      <Drawing {...props} />
      {/* Bigger than the dots, so they're easy to hit. */}
      {points.map((p) => (
        <circle
          key={p.id}
          cx={x(p.x)}
          cy={y(p.y)}
          r={9}
          fill="transparent"
          style={{ cursor: "pointer" }}
          onPointerEnter={() => setHovered(p.id)}
          onPointerLeave={() => setHovered(null)}
          onClick={() => onToggle(p.id)}
        />
      ))}
      {point && (
        <HoverCard
          bounds={plot}
          x={x(point.x)}
          y={y(point.y)}
          title={point.name}
          rows={[
            { label: xStat.label, value: formatValue(xStat, point.x, options.perMatch) },
            { label: yStat.label, value: formatValue(yStat, point.y, options.perMatch) },
          ]}
          fonts={fonts}
        />
      )}
    </g>
  )
}

function scalesFor(box: Box, points: Point[]) {
  const plot = { x: box.x + 48, y: box.y + 24, w: box.w - 60, h: box.h - 24 - 44 }
  const xRange = axisRange(points.map((p) => p.x))
  const yRange = axisRange(points.map((p) => p.y))
  return {
    plot,
    xRange,
    yRange,
    x: scaleLinear(xRange, [plot.x, plot.x + plot.w]),
    y: scaleLinear(yRange, [plot.y + plot.h, plot.y]),
  }
}

// Where everything goes. Labels are placed in order of how little freedom they
// have: ratio lines' and medians' beside their lines, then r near the end of
// the trend line, then the names in what's left.
function layOut({ box, fonts, points, xStat, yStat, options, players }: Props) {
  const scales = scalesFor(box, points)
  const { plot, xRange, yRange, x, y } = scales
  const right = plot.x + plot.w
  const bottom = plot.y + plot.h
  const at = (px: number, py: number) => ({ x: x(px), y: y(py) })

  const byId = new Map(points.map((p) => [p.id, p]))
  const picked = players.flatMap((player) => {
    const point = byId.get(player.id)
    return point ? [{ player, name: point.name, ...at(point.x, point.y) }] : []
  })
  const pickedDots = picked.map((p) => ({ x: p.x - 9, y: p.y - 9, w: 18, h: 18 }))

  const guideWidth = (text: string, family: string, weight: number) =>
    textWidth(text, GUIDE_SIZE, weight, family) + 8

  const ratios: { times: number; from: XY; to: XY; label: Box }[] = []
  if (options.guides === "ratios") {
    for (const times of RATIO_LINES) {
      const span = ratioLineSpan(times, xRange, yRange)
      if (!span) continue
      const [from, to] = span.map((value) => at(value, times * value))
      const w = guideWidth(`${times}×`, fonts.numbers, 600)
      const steep = from.y - to.y > to.x - from.x
      // Just before the line leaves the plot, or further back along it.
      const spots = [1, 0.92, 0.84, 0.76, 0.68, 0.6, 0.5, 0.4].map((along) => ({
        x: Math.max(plot.x + 2, from.x + (to.x - from.x) * along - w - (steep ? 5 : 2)),
        y: from.y + (to.y - from.y) * along - (steep ? 8 : 21),
        w,
        h: 16,
      }))
      const inside = spots.filter((s) => s.y >= plot.y + 2 && s.y <= bottom - 18)
      const busy = [...pickedDots, ...ratios.map((r) => r.label)]
      ratios.push({ times, from, to, label: firstClear(inside.length ? inside : spots, busy) })
    }
  }

  let medians = null
  if (options.guides === "medians") {
    const [mx, my] = [median(points.map((p) => p.x)), median(points.map((p) => p.y))]
    const xText = `Median ${formatValue(xStat, mx, options.perMatch)}`
    const yText = `Median ${formatValue(yStat, my, options.perMatch)}`
    const [xw, yw] = [guideWidth(xText, fonts.text, 400), guideWidth(yText, fonts.text, 400)]
    const { x: atX, y: atY } = at(mx, my)
    const xLabel = firstClear(
      [
        { x: atX + 3, y: plot.y + 1, w: xw, h: 17 },
        { x: atX - xw - 3, y: plot.y + 1, w: xw, h: 17 },
        ...[22, 60, 100, 150, 200].map((down) => ({ x: atX + 3, y: plot.y + down, w: xw, h: 17 })),
      ].filter((spot) => spot.x + spot.w <= right && spot.x >= plot.x),
      pickedDots,
    )
    const yLabel = firstClear(
      [-20, 3, -32, -44].flatMap((down) =>
        [0, 30, 60, 90, 120, 150, 180, 220, 260, 320, 380]
          .filter((left) => left < plot.w - yw)
          .map((left) => ({ x: right - yw - left, y: atY + down, w: yw, h: 17 })),
      ),
      [...pickedDots, xLabel],
    )
    medians = { atX, atY, xText, yText, xLabel, yLabel }
  }

  const guideLabels = [
    ...ratios.map((r) => r.label),
    ...(medians ? [medians.xLabel, medians.yLabel] : []),
  ]
  const dots = points.map((p) => ({ x: x(p.x) - 5, y: y(p.y) - 5, w: 10, h: 10 }))
  const guideLines = [
    ...ratios.flatMap((r) => alongLine(r.from, r.to)),
    ...(medians
      ? [
          ...alongLine({ x: medians.atX, y: plot.y }, { x: medians.atX, y: bottom }),
          ...alongLine({ x: plot.x, y: medians.atY }, { x: right, y: medians.atY }),
        ]
      : []),
  ]

  let trend = null
  const fit = options.trend ? trendLine(points) : null
  if (fit) {
    const xs = points.map((p) => p.x)
    const [from, to] = [Math.min(...xs), Math.max(...xs)].map((value) =>
      at(value, fit.intercept + fit.slope * value),
    )
    const text = `r = ${fit.r.toFixed(2)}`
    const size = {
      w: textWidth(text, LABEL_SIZE, 600, fonts.numbers) + 10,
      h: LABEL_SIZE + 6,
    }
    const label = placeLineLabel(from, to, size, {
      bounds: plot,
      avoid: [...pickedDots, ...guideLabels],
      prefer: [...dots, ...guideLines],
    })
    trend = { from, to, text, label }
  }

  const names = placeNames(
    picked.map((p) => ({
      x: p.x,
      y: p.y,
      r: 7,
      w: textWidth(p.name, LABEL_SIZE, 600, fonts.text) + 2,
      h: LABEL_SIZE + 6,
    })),
    {
      bounds: plot,
      avoid: [...pickedDots, ...guideLabels, ...(trend ? [trend.label] : [])],
      prefer: [...dots, ...guideLines, ...(trend ? alongLine(trend.from, trend.to) : [])],
    },
  )
  return { ...scales, picked, ratios, medians, trend, names }
}
type XY = { x: number; y: number }

// Everything but hovering, which would otherwise place every label again each
// time the pointer meets a dot.
const Drawing = memo(function Drawing(props: Props) {
  const { box, fonts, points, xStat, yStat, options, players } = props
  const { plot, xRange, yRange, x, y, picked, ratios, medians, trend, names } = layOut(props)
  const clip = useId()
  const isPicked = new Set(players.map((player) => player.id))
  return (
    <g>
      <clipPath id={clip}>
        <rect x={plot.x} y={plot.y} width={plot.w} height={plot.h} />
      </clipPath>
      <YGrid
        plot={plot}
        ticks={axisTicks(yStat, yRange, 6)}
        at={y}
        format={(value) => formatTick(yStat, value)}
        fonts={fonts}
      />
      <AxisName fonts={fonts} x={box.x} y={box.y + 12}>
        {valueName(yStat, options.perMatch)}
      </AxisName>
      <XAxis
        plot={plot}
        name={valueName(xStat, options.perMatch)}
        ticks={axisTicks(xStat, xRange, plot.w > 700 ? 8 : 5)}
        at={x}
        format={(value) => formatTick(xStat, value)}
        fonts={fonts}
      />
      {ratios.map(({ times, from, to }) => (
        <line
          key={times}
          x1={from.x}
          y1={from.y}
          x2={to.x}
          y2={to.y}
          stroke={COLORS.guide}
          strokeDasharray="7 5"
        />
      ))}
      {medians && (
        <g stroke={COLORS.guide} strokeDasharray="2 4">
          <line x1={medians.atX} x2={medians.atX} y1={plot.y} y2={plot.y + plot.h} />
          <line x1={plot.x} x2={plot.x + plot.w} y1={medians.atY} y2={medians.atY} />
        </g>
      )}
      {trend && (
        <line
          clipPath={`url(#${clip})`}
          x1={trend.from.x}
          y1={trend.from.y}
          x2={trend.to.x}
          y2={trend.to.y}
          stroke={COLORS.ink}
          strokeWidth={2}
        />
      )}
      {points.map(
        (p) =>
          !isPicked.has(p.id) && (
            <circle
              key={p.id}
              cx={x(p.x)}
              cy={y(p.y)}
              r={4.5}
              fill={COLORS.mark}
              fillOpacity={0.85}
              stroke={COLORS.background}
            />
          ),
      )}
      {medians && (
        <>
          <OutlinedText at={medians.xLabel} size={GUIDE_SIZE} family={fonts.text}>
            {medians.xText}
          </OutlinedText>
          <OutlinedText at={medians.yLabel} size={GUIDE_SIZE} family={fonts.text}>
            {medians.yText}
          </OutlinedText>
        </>
      )}
      {ratios.map(({ times, label }) => (
        <OutlinedText key={times} at={label} size={GUIDE_SIZE} family={fonts.numbers} weight={600}>
          {`${times}×`}
        </OutlinedText>
      ))}
      {picked.map((p, i) => {
        if (!needsPointer(names[i], p)) return null
        const near = nearestPoint(names[i], p)
        return (
          <line key={p.player.id} x1={p.x} y1={p.y} x2={near.x} y2={near.y} stroke={COLORS.ink2} />
        )
      })}
      {picked.map((p) => (
        <circle
          key={p.player.id}
          cx={p.x}
          cy={p.y}
          r={7}
          fill={colorOf(p.player)}
          stroke={COLORS.background}
          strokeWidth={2}
        />
      ))}
      {picked.map((p, i) => (
        <OutlinedText
          key={p.player.id}
          at={names[i]}
          size={LABEL_SIZE}
          family={fonts.text}
          weight={600}
          color={colorOf(p.player)}
        >
          {p.name}
        </OutlinedText>
      ))}
      {trend && (
        <OutlinedText
          at={trend.label}
          size={LABEL_SIZE}
          family={fonts.numbers}
          weight={600}
          color={COLORS.ink}
        >
          {trend.text}
        </OutlinedText>
      )}
    </g>
  )
})

// A label in the middle of its box, outlined in the background's color so it
// reads over whatever it can't avoid.
function OutlinedText({
  at,
  size,
  family,
  weight = 400,
  color = COLORS.ink2,
  children,
}: {
  at: Box
  size: number
  family: Fonts[keyof Fonts]
  weight?: number
  color?: string
  children: string
}) {
  return (
    <text
      x={at.x + at.w / 2}
      y={at.y + at.h / 2 + size * 0.35}
      textAnchor="middle"
      fontFamily={family}
      fontSize={size}
      fontWeight={weight}
      fill={color}
      stroke={COLORS.background}
      strokeWidth={3.5}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {children}
    </text>
  )
}
