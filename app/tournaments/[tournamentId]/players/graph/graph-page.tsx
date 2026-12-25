"use client"

import { useDeferredValue, useMemo, useRef, useState } from "react"
import { ArrowLeft, Download } from "lucide-react"

import { Flag } from "@/components/common/flag"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SearchSelect } from "@/components/ui/search-select"
import { Segmented } from "@/components/ui/segmented"
import type { PlayerRow } from "@/lib/types"
import { cn } from "@/lib/utils"

import { PickedPlayers } from "../picked-players"
import { getStat } from "../stats"
import { MAX_PLAYERS, type Picks } from "../use-picks"
import type { Filters } from "../use-player-stats"
import { HistogramControls, ScatterControls } from "./graph-options"
import { GraphImage } from "./graph-image"
import { Histogram } from "./histogram"
import type { Box } from "./label-placement"
import { Leaderboard } from "./leaderboard"
import {
  axisRange,
  RATIO_LINES,
  rankPlayers,
  ratioLineSpan,
  scatterPoints,
  shownRanks,
  statValue,
  trendLine,
  type Dataset,
  type Point,
} from "./math"
import type { GraphOptions, ScatterOptions } from "./options"
import { saveImage } from "./save-image"
import { Scatterplot } from "./scatterplot"
import {
  formatValue,
  histogramTitle,
  leaderboardTitle,
  scatterTitle,
  subtitle,
  type Scope,
} from "./text"
import { SIZES, type Fonts, type SizeName } from "./theme"
import { useGraphFonts } from "./use-graph-fonts"

const MAX_TITLE = 80

type GraphPageProps = {
  scope: Scope
  rows: PlayerRow[]
  shownFilters: Filters // the ones `rows` were worked out for
  isStale: boolean // new rows are loading
  picks: Picks
  options: GraphOptions
  onOptionsChange: (options: GraphOptions) => void
  allPlayers: PlayerRow[] // whoever can be added, by name
  names: ReadonlyMap<string, string>
  onBack: () => void
}

// In the table's place once a graph is opened. One stat makes a histogram or a
// leaderboard, two make a scatterplot.
export default function GraphPage(props: GraphPageProps) {
  const root = useRef<HTMLDivElement>(null)
  const letters = useMemo(
    () => [...new Set([...props.names.values()].join(""))].join(""),
    [props.names],
  )
  const fonts = useGraphFonts(root, letters)
  return (
    <div ref={root} className="min-h-[600px]">
      {fonts && <LoadedGraphPage {...props} fonts={fonts} />}
    </div>
  )
}

function LoadedGraphPage({
  scope,
  rows,
  shownFilters,
  isStale,
  picks,
  options: currentOptions,
  onOptionsChange,
  allPlayers,
  names,
  onBack,
  fonts,
}: GraphPageProps & { fonts: Fonts }) {
  // A wide image is unreadable at a phone's width, so phones start with tall.
  const [size, setSize] = useState<SizeName>(() => (window.innerWidth < 700 ? "tall" : "wide"))
  const [customTitle, setCustomTitle] = useState<string | null>(null)
  const [saving, setSaving] = useState<"no" | "saving" | "failed">("no")
  const image = useRef<SVGSVGElement>(null)
  // Placing labels takes a moment, so the controls don't wait for it.
  const options = useDeferredValue(currentOptions)

  const data = useMemo<Dataset>(
    () => ({ rows, matches: shownFilters.matches.length }),
    [rows, shownFilters],
  )
  const stats = picks.stats.map(getStat)
  const isScatter = stats.length === 2
  const graph = isScatter
    ? scatterGraph({ data, stats, options: options.scatter, picks, fonts })
    : statGraph({ data, stats, options: options.histogram, picks, fonts, names })
  const title = customTitle?.trim() || graph.title
  const { base, filtered } = subtitle(scope, shownFilters, stats)

  const save = async () => {
    if (!image.current) return
    setSaving("saving")
    try {
      await saveImage(image.current, SIZES[size].scale, title)
      setSaving("no")
    } catch (error) {
      console.error(error)
      setSaving("failed")
    }
  }

  const isFull = picks.players.length >= MAX_PLAYERS
  const perMatch = options.histogram.perMatch
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-[7px] px-3.5 py-2.5">
        <Button onClick={onBack}>
          <ArrowLeft />
          Back to table
        </Button>
        <div className="flex min-w-0 flex-[1_1_260px] items-center gap-2.5 max-lg:order-1 max-lg:basis-full">
          <Input
            aria-label="Title"
            maxLength={MAX_TITLE}
            className="max-w-[430px] px-[11px] font-title font-bold md:text-[16.5px]"
            value={customTitle ?? graph.title}
            onChange={(event) => setCustomTitle(event.target.value)}
          />
          {customTitle !== null && customTitle !== graph.title && (
            <button
              type="button"
              onClick={() => setCustomTitle(null)}
              className="cursor-pointer text-control whitespace-nowrap text-ink-2 underline hover:text-ink focus-visible:outline-2 focus-visible:outline-white"
            >
              Reset title
            </button>
          )}
        </div>
        {/* Where they don’t all fit, Save stays beside Back, and the title and size
            take a line each under them. */}
        <div className="max-lg:order-2">
          <Segmented
            label="Size"
            showLabel
            options={(Object.keys(SIZES) as SizeName[]).map((name) => ({
              value: name,
              label: SIZES[name].label,
            }))}
            value={size}
            onChange={setSize}
          />
        </div>
        <Button
          variant="primary"
          onClick={save}
          disabled={saving === "saving"}
          className="max-lg:ml-auto lg:ml-1.5"
        >
          <Download />
          Save
        </Button>
        {saving === "failed" && (
          <p
            role="alert"
            className="order-last basis-full text-control text-[#ff9d8f] md:text-right"
          >
            Couldn’t make the image. Try saving it again.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-3.5 pt-0.5 pb-2.5">
        {isScatter ? (
          <ScatterControls
            stats={picks.stats}
            onStatsChange={picks.setStats}
            options={currentOptions.scatter}
            onChange={(scatter) => onOptionsChange({ ...currentOptions, scatter })}
          />
        ) : (
          <HistogramControls
            stat={picks.stats[0]}
            onStatChange={(stat) => picks.setStats([stat])}
            options={currentOptions.histogram}
            onChange={(histogram) => onOptionsChange({ ...currentOptions, histogram })}
            playerCount={rankPlayers(data, stats[0]).length}
          />
        )}
      </div>

      <div className="flex flex-wrap border-t border-line">
        <div
          aria-busy={isStale}
          className={cn(
            "min-w-0 flex-[1_1_640px] transition-opacity duration-200",
            isStale && "opacity-50",
          )}
        >
          <GraphImage
            ref={image}
            size={size}
            title={title}
            subtitle={base}
            filtered={filtered}
            note={graph.note}
            fonts={fonts}
          >
            {graph.draw}
          </GraphImage>
        </div>
        <aside className="flex-[0_0_236px] px-4 pt-6 pb-4 max-[960px]:flex-[1_1_100%] max-[960px]:border-t max-[960px]:border-line max-[960px]:pt-4">
          <h2 className="mb-1.5 flex justify-between text-sm font-semibold text-ink">
            Players
            <span className="font-normal text-ink-2 tabular-nums">
              {picks.players.length} of {MAX_PLAYERS}
            </span>
          </h2>
          <div className="mb-2">
            <PickedPlayers
              stacked
              players={picks.players}
              names={names}
              onRemove={picks.togglePlayer}
              detail={
                isScatter
                  ? undefined
                  : (id) => {
                      const row = rows.find((r) => r.epicId === id)
                      const value = statValue(row, stats[0], data, perMatch)
                      return formatValue(stats[0], value, perMatch)
                    }
              }
            />
          </div>
          <SearchSelect
            label="Add a player"
            size="sm"
            className="w-full"
            keepOpen
            disabled={isFull}
            items={allPlayers
              .filter((row) => !picks.players.some((player) => player.id === row.epicId))
              .map((row) => ({
                value: row.epicId,
                label: row.player,
                icon: <Flag token={row.country} className="shrink-0 text-[13px]" />,
              }))}
            onSelect={picks.togglePlayer}
            placeholder="Search players"
            empty="No player by that name."
          >
            {isFull ? `Limit of ${MAX_PLAYERS} reached` : "Add player"}
          </SearchSelect>
        </aside>
      </div>
    </>
  )
}

type Graph = { title: string; note: string; draw: (box: Box) => React.ReactNode }
type GraphInput<O> = {
  data: Dataset
  stats: ReturnType<typeof getStat>[]
  options: O
  picks: Picks
  fonts: Fonts
}

function statGraph({
  data,
  stats: [stat],
  options,
  picks,
  fonts,
  names,
}: GraphInput<GraphOptions["histogram"]> & { names: ReadonlyMap<string, string> }): Graph {
  const shared = { data, stat, options, players: picks.players, fonts }
  if (options.view === "histogram") {
    return {
      title: histogramTitle(stat, options.perMatch),
      note: "",
      draw: (box) => <Histogram box={box} names={names} {...shared} />,
    }
  }
  const ranked = rankPlayers(data, stat, options)
  return {
    title: leaderboardTitle(stat, shownRanks(options.ranks, ranked.length), options),
    note: "",
    draw: (box) => (
      <Leaderboard box={box} ranked={ranked} onToggle={picks.togglePlayer} {...shared} />
    ),
  }
}

function scatterGraph({
  data,
  stats: [x, y],
  options,
  picks,
  fonts,
}: GraphInput<ScatterOptions>): Graph {
  const points = scatterPoints(data, x, y, options.perMatch)
  return {
    title: scatterTitle(x, y),
    note: scatterNote(points, x.label, y.label, options),
    draw: (box) => (
      <Scatterplot
        box={box}
        points={points}
        xStat={x}
        yStat={y}
        options={options}
        players={picks.players}
        onToggle={picks.togglePlayer}
        fonts={fonts}
      />
    ),
  }
}

// Says what the lines are, or why there are none.
function scatterNote(points: Point[], x: string, y: string, options: ScatterOptions): string {
  if (points.length === 0) return ""
  const notes = []
  if (options.guides === "medians") notes.push("Dotted lines are medians.")
  if (options.trend) {
    notes.push(
      trendLine(points)
        ? `Trend line fits all ${points.length} players.`
        : "Not enough variation to fit a trend line.",
    )
  }
  if (options.guides === "ratios") {
    const xRange = axisRange(points.map((p) => p.x))
    const yRange = axisRange(points.map((p) => p.y))
    const crosses = RATIO_LINES.some((times) => ratioLineSpan(times, xRange, yRange))
    notes.push(
      crosses
        ? `Dashed lines show ${y} as a multiple of ${x}.`
        : "No ratio line crosses this graph.",
    )
  }
  return notes.join(" ")
}
