import type { ReactNode, SVGProps } from "react"
import { scaleLinear } from "d3-scale"

import type { PlayerStat } from "../stats"
import type { Box } from "./label-placement"
import type { Range } from "./math"
import { textWidth } from "./measure"
import { AXIS_SIZE, COLORS, LABEL_SIZE, tabular, type Fonts } from "./theme"

// The pieces every graph is drawn from. All styling is in attributes, not
// classes: a saved image has no stylesheet.

// Round values along an axis: about `count` of them, on whole minutes or hours
// for a duration.
export function axisTicks(stat: PlayerStat, [from, to]: Range, count: number): number[] {
  if (stat.kind !== "duration") return scaleLinear([from, to], [0, 1]).ticks(count)
  const steps = [60, 120, 300, 600, 900, 1800, 3600, 7200]
  const step = steps.find((s) => (to - from) / s <= count) ?? 14400
  const ticks = []
  for (let at = Math.ceil(from / step) * step; at <= to; at += step) ticks.push(at)
  return ticks
}

export function AxisText({ fonts, ...props }: { fonts: Fonts } & SVGProps<SVGTextElement>) {
  return (
    <text
      fontFamily={fonts.numbers}
      fontSize={AXIS_SIZE}
      fill={COLORS.ink2}
      style={tabular}
      {...props}
    />
  )
}

export function AxisName({ fonts, ...props }: { fonts: Fonts } & SVGProps<SVGTextElement>) {
  return (
    <text
      fontFamily={fonts.text}
      fontSize={LABEL_SIZE}
      fontWeight={600}
      fill={COLORS.ink}
      {...props}
    />
  )
}

// The x-axis under a plot: its line, its ticks, and what it measures.
export function XAxis({
  plot,
  name,
  ticks,
  at,
  format,
  fonts,
}: {
  plot: Box
  name: string
  ticks: number[]
  at: (value: number) => number
  format: (value: number) => string
  fonts: Fonts
}) {
  const bottom = plot.y + plot.h
  return (
    <g>
      <line x1={plot.x} x2={plot.x + plot.w} y1={bottom} y2={bottom} stroke={COLORS.axis} />
      {ticks.map((value) => (
        <AxisText key={value} fonts={fonts} x={at(value)} y={bottom + 17} textAnchor="middle">
          {format(value)}
        </AxisText>
      ))}
      <AxisName fonts={fonts} x={plot.x + plot.w} y={bottom + 38} textAnchor="end">
        {name}
      </AxisName>
    </g>
  )
}

// The y-axis's grid lines, each with its value.
export function YGrid({
  plot,
  ticks,
  at,
  format,
  fonts,
}: {
  plot: Box
  ticks: number[]
  at: (value: number) => number
  format: (value: number) => string
  fonts: Fonts
}) {
  return ticks.map((value) => (
    <g key={value}>
      <line x1={plot.x} x2={plot.x + plot.w} y1={at(value)} y2={at(value)} stroke={COLORS.grid} />
      <AxisText fonts={fonts} x={plot.x - 8} y={at(value) + 4} textAnchor="end">
        {format(value)}
      </AxisText>
    </g>
  ))
}

// What a color stands for, where the graph can't say it beside the thing itself.
export function LegendRow({
  x,
  y,
  name,
  color,
  fonts,
}: {
  x: number
  y: number
  name: string
  color: string
  fonts: Fonts
}) {
  return (
    <g>
      <rect x={x} y={y - 10} width={11} height={11} fill={color} />
      <text
        x={x + 17}
        y={y}
        fontFamily={fonts.text}
        fontSize={LABEL_SIZE}
        fontWeight={600}
        fill={COLORS.ink}
      >
        {name}
      </text>
    </g>
  )
}

// In place of a graph with nothing to draw.
export function EmptyGraph({
  box,
  fonts,
  children,
}: {
  box: Box
  fonts: Fonts
  children: ReactNode
}) {
  return (
    <text
      x={box.x + box.w / 2}
      y={box.y + box.h / 2}
      textAnchor="middle"
      fontFamily={fonts.text}
      fontSize={LABEL_SIZE + 1}
      fill={COLORS.ink2}
    >
      {children}
    </text>
  )
}

// Follows the pointer, so it's for the page only: `data-screen-only` keeps it
// out of a saved image (save-image.ts).
export function HoverCard({
  bounds,
  x,
  y,
  title,
  rows,
  fonts,
}: {
  bounds: Box
  x: number
  y: number
  title: string
  rows: { label: string; value: string; color?: string }[]
  fonts: Fonts
}) {
  const lineHeight = LABEL_SIZE + 6
  const labels = Math.max(...rows.map((r) => textWidth(r.label, LABEL_SIZE, 400, fonts.text)))
  const values = Math.max(...rows.map((r) => textWidth(r.value, LABEL_SIZE, 600, fonts.numbers)))
  const width = Math.max(labels + values + 44, textWidth(title, LABEL_SIZE, 600, fonts.text) + 20)
  const height = lineHeight * (rows.length + 1) + 12
  // To the right of the point, or the left where there's no room.
  const fitsRight = x + 14 + width <= bounds.x + bounds.w
  const left = fitsRight ? x + 14 : Math.max(bounds.x, x - 14 - width)
  const lowest = bounds.y + bounds.h - height - 4
  const top = Math.max(bounds.y + 4, Math.min(y - height / 2, lowest))
  return (
    <g data-screen-only pointerEvents="none" fontSize={LABEL_SIZE} fontFamily={fonts.text}>
      <rect
        x={left}
        y={top}
        width={width}
        height={height}
        rx={3}
        fill={COLORS.background}
        stroke={COLORS.ink2}
      />
      <text x={left + 10} y={top + lineHeight} fontWeight={600} fill={COLORS.ink}>
        {title}
      </text>
      {rows.map((row, i) => (
        <g key={row.label} transform={`translate(0 ${top + lineHeight * (i + 2)})`}>
          <text x={left + 10} fill={row.color ?? COLORS.ink2}>
            {row.label}
          </text>
          <text
            x={left + width - 10}
            textAnchor="end"
            fill={COLORS.ink}
            fontWeight={600}
            fontFamily={fonts.numbers}
            style={tabular}
          >
            {row.value}
          </text>
        </g>
      ))}
    </g>
  )
}

// What every graph component takes.
export type PlotProps = {
  box: Box // the room it has, axes and labels included
  fonts: Fonts
}
