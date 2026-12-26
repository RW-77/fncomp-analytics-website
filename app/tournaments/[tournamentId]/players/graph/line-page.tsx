"use client"

import { useDeferredValue, useMemo } from "react"

import { Button } from "@/components/ui/button"

import { getStat, isRatio } from "../stats"
import type { ShownSeries } from "../use-stat-series"
import { GraphLayout, type Graph } from "./graph-layout"
import { LineControls } from "./graph-options"
import type { GraphPageProps } from "./graph-page"
import { LinePlot } from "./line-plot"
import { lineGraph } from "./lines"
import { statValue } from "./math"
import { applicableOptions, MAX_BAR_PLAYERS, MAX_LINES } from "./options"
import { EmptyGraph } from "./svg"
import { formatValue, lineTitle, subtitle } from "./text"
import type { Fonts } from "./theme"

// One stat for up to 10 picked players, against match time, distance or match.
// What it draws is `series.shown`: the last numbers that loaded, with the stat
// and filters they're for, which can be behind what's chosen.
export function LinePage({
  scope,
  shownFilters,
  isStale,
  picks,
  options: allOptions,
  onOptionsChange,
  names,
  series: { shown, isLoading, failed, retry },
  noData,
  fonts,
  ...layout
}: GraphPageProps & { series: ShownSeries; noData: ReadonlySet<string>; fonts: Fonts }) {
  const chosen = allOptions.line
  const deferred = useDeferredValue(chosen)
  const stat = getStat(shown?.stat ?? picks.stats[0])
  const filters = shown?.filters ?? shownFilters
  const { players } = picks
  const options = useMemo(
    () => applicableOptions(deferred, stat, players.length),
    [deferred, stat, players.length],
  )
  const graph = useMemo(
    () =>
      shown &&
      lineGraph({
        stat,
        series: shown.series,
        options,
        distance: shown.filters.distance,
        time: shown.filters.time,
        lobbySize: shown.rows.length,
      }),
    [shown, stat, options],
  )
  // As the filter numbers them. A match that came in since the page loaded
  // isn't in it, and is the latest.
  const matchNumbers = (shown?.series.matches ?? []).map((id, i) => {
    const place = scope.matches.findIndex((match) => match.id === id)
    return place === -1 ? i + 1 : place + 1
  })

  const draw: Graph["draw"] = (box) => {
    if (graph) {
      return (
        <LinePlot
          box={box}
          fonts={fonts}
          stat={stat}
          graph={graph}
          options={options}
          matchNumbers={matchNumbers}
          players={players}
          names={names}
        />
      )
    }
    return (
      <EmptyGraph box={box} fonts={fonts}>
        {failed ? "This graph couldn’t load." : "Loading…"}
      </EmptyGraph>
    )
  }

  const notes: string[] = []
  const lines = graph ? [...graph.lines.values()] : []
  const { axis } = options
  if (axis === "time" && options.view.time === "total" && matchNumbers.length > 1) {
    const all = matchNumbers.length === scope.matches.length ? "All " : ""
    notes.push(`${all}${matchNumbers.length} matches share one match clock.`)
  }
  if (lines.some((line) => line.eliminatedAt !== null)) {
    notes.push("An open circle marks an elimination.")
  }
  if (axis === "match" && lines.some((line) => line.points.some((point) => point.y === null))) {
    notes.push("A gap is a match without a value for that player.")
  }
  if (shown && players.some(({ id }) => shown.series.players[id]?.played.length === 0)) {
    notes.push(
      matchNumbers.length === 1
        ? "A player without a line wasn’t in the match."
        : "A player without a line wasn’t in these matches.",
    )
  }

  const perMatch = options.perMatch && axis !== "match"
  return (
    <GraphLayout
      {...layout}
      graph={{
        title: lineTitle(stat, options),
        subtitle: subtitle(scope, filters, [stat]),
        note: notes.join(" "),
        draw,
      }}
      isStale={isStale || isLoading}
      controls={
        <>
          <LineControls
            stat={picks.stats[0]}
            onStatChange={(stat) => picks.setStats([stat])}
            noData={noData}
            options={chosen}
            onChange={(line) => onOptionsChange({ ...allOptions, line })}
            playerCount={players.length}
          />
          {failed && (
            <p role="alert" className="flex basis-full items-center gap-2 text-control text-danger">
              {shown
                ? "Couldn’t load this. The graph is from before the change."
                : "Couldn’t load this graph."}
              <Button size="sm" onClick={retry}>
                Try again
              </Button>
            </p>
          )}
        </>
      }
      picks={picks}
      players={{ most: options.bars ? MAX_BAR_PLAYERS : MAX_LINES, least: 1 }}
      detail={
        shown
          ? (id) => {
              const row = shown.rows.find((r) => r.epicId === id)
              const data = { rows: shown.rows, matches: shown.filters.matches.length }
              // The table leaves out players who did nothing under the filters.
              const isZero = !row && !isRatio(stat) && shown.series.players[id]?.played.length
              const value = isZero ? 0 : statValue(row, stat, data, perMatch)
              return formatValue(stat, value, perMatch)
            }
          : undefined
      }
      names={names}
      fonts={fonts}
    />
  )
}
