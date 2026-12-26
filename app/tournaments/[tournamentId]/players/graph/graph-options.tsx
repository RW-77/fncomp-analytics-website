"use client"

import { useState } from "react"
import { ArrowLeftRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SearchSelect } from "@/components/ui/search-select"
import { Segmented } from "@/components/ui/segmented"
import { Switch } from "@/components/ui/switch"

import { DISTANCE_COLUMNS } from "@/lib/stat-capabilities"

import { getStat, isRatio, PLAYER_STATS } from "../stats"
import { shownRanks, typedRanks, type Range } from "./math"
import {
  applicableOptions,
  MAX_BAR_PLAYERS,
  type HistogramOptions,
  type LineAxis,
  type LineOptions,
  type ScatterOptions,
} from "./options"

const TOTAL_OR_PER_MATCH = [
  { value: false, label: "Total" },
  { value: true, label: "Per match" },
]

export function HistogramControls({
  stat,
  onStatChange,
  options,
  onChange,
  playerCount,
}: {
  stat: string
  onStatChange: (stat: string) => void
  options: HistogramOptions
  onChange: (options: HistogramOptions) => void
  playerCount: number // with a value for this stat
}) {
  const set = (change: Partial<HistogramOptions>) => onChange({ ...options, ...change })
  return (
    <>
      <StatSelect tag="Stat" value={stat} onChange={onStatChange} />
      <Segmented
        label="Show as"
        showLabel
        size="sm"
        options={[
          { value: "histogram", label: "Histogram" },
          { value: "leaderboard", label: "Leaderboard" },
        ]}
        value={options.view}
        onChange={(view) => set({ view })}
      />
      {!isRatio(getStat(stat)) && (
        <Segmented
          label="Value"
          showLabel
          size="sm"
          options={TOTAL_OR_PER_MATCH}
          value={options.perMatch}
          onChange={(perMatch) => set({ perMatch })}
        />
      )}
      {options.view === "histogram" ? (
        <>
          <Segmented
            label="Bars"
            showLabel
            size="sm"
            options={[
              { value: 6, label: "Fewer" },
              { value: 10, label: "Normal" },
              { value: 16, label: "More" },
            ]}
            value={options.bars}
            onChange={(bars) => set({ bars })}
          />
          <Switch
            label="Median line"
            checked={options.median}
            onChange={(median) => set({ median })}
          />
        </>
      ) : (
        <>
          <Segmented
            label="Order"
            showLabel
            size="sm"
            options={[
              { value: false, label: "Highest first" },
              { value: true, label: "Lowest first" },
            ]}
            value={options.lowestFirst}
            onChange={(lowestFirst) => set({ lowestFirst })}
          />
          <RankFields
            ranks={options.ranks}
            onChange={(ranks) => set({ ranks })}
            total={playerCount}
            lowestFirst={options.lowestFirst}
          />
        </>
      )}
    </>
  )
}

export function ScatterControls({
  stats: [x, y],
  onStatsChange,
  options,
  onChange,
}: {
  stats: string[]
  onStatsChange: (stats: [string, string]) => void
  options: ScatterOptions
  onChange: (options: ScatterOptions) => void
}) {
  const set = (change: Partial<ScatterOptions>) => onChange({ ...options, ...change })
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <StatSelect tag="X" value={x} other={y} onChange={(key) => onStatsChange([key, y])} />
        <Button
          size="sm"
          className="w-ctl-sm px-0"
          aria-label="Swap axes"
          title="Swap axes"
          onClick={() => onStatsChange([y, x])}
        >
          <ArrowLeftRight className="size-3.5" />
        </Button>
        <StatSelect tag="Y" value={y} other={x} onChange={(key) => onStatsChange([x, key])} />
      </div>
      {!(isRatio(getStat(x)) && isRatio(getStat(y))) && (
        <Segmented
          label="Value"
          showLabel
          size="sm"
          options={TOTAL_OR_PER_MATCH}
          value={options.perMatch}
          onChange={(perMatch) => set({ perMatch })}
        />
      )}
      <Segmented
        label="Guides"
        showLabel
        size="sm"
        options={[
          { value: "medians", label: "Medians" },
          { value: "ratios", label: "Ratio lines" },
          { value: "none", label: "None" },
        ]}
        value={options.guides}
        onChange={(guides) => set({ guides })}
      />
      <Switch label="Trend line" checked={options.trend} onChange={(trend) => set({ trend })} />
    </>
  )
}

export function LineControls({
  stat,
  onStatChange,
  noData,
  options: chosen,
  onChange,
  playerCount,
}: {
  stat: string
  onStatChange: (stat: string) => void
  noData: ReadonlySet<string> // stats this tournament has nothing for
  options: LineOptions
  onChange: (options: LineOptions) => void
  playerCount: number
}) {
  const { label } = getStat(stat)
  const ratio = isRatio(getStat(stat))
  const options = applicableOptions(chosen, getStat(stat), playerCount)
  const { axis } = options
  const view = options.view[axis]
  const set = (change: Partial<LineOptions>) => onChange({ ...chosen, ...change })

  const noDistance = DISTANCE_COLUMNS.has(stat) ? undefined : `${label} has no distances`
  const noTotal = ratio ? `${label} has no running total` : undefined
  const noBars =
    axis === "match" && playerCount > MAX_BAR_PLAYERS
      ? `Bars fit up to ${MAX_BAR_PLAYERS} players`
      : undefined
  return (
    <>
      <StatSelect tag="Stat" value={stat} noData={noData} onChange={onStatChange} />
      <Segmented<LineAxis>
        label="Plot against"
        showLabel
        size="sm"
        options={[
          { value: "time", label: "Match time" },
          { value: "distance", label: "Distance", disabledReason: noDistance },
          { value: "match", label: "Match" },
        ]}
        value={axis}
        onChange={(axis) => set({ axis })}
      />
      <Segmented
        label="Show"
        showLabel
        size="sm"
        options={[
          { value: "total", label: "Cumulative", disabledReason: noTotal },
          { value: "bins", label: axis === "match" ? "Each match" : "Per bin" },
        ]}
        value={view}
        onChange={(view) => set({ view: { ...chosen.view, [axis]: view } })}
      />
      {axis === "time" && view === "bins" && (
        <Segmented
          label="Bin (min)"
          showLabel
          size="sm"
          options={[1, 2, 5].map((value) => ({ value, label: String(value) }))}
          value={options.minutes}
          onChange={(minutes) => set({ minutes })}
        />
      )}
      {axis === "distance" && view === "bins" && (
        <Segmented
          label="Bin (m)"
          showLabel
          size="sm"
          options={[25, 50, 100].map((value) => ({ value, label: String(value) }))}
          value={options.meters}
          onChange={(meters) => set({ meters })}
        />
      )}
      {axis === "match" && (
        <Segmented
          label="Draw as"
          showLabel
          size="sm"
          options={[
            { value: false, label: "Line" },
            { value: true, label: "Bars", disabledReason: noBars },
          ]}
          value={options.bars}
          onChange={(bars) => set({ bars })}
        />
      )}
      {axis !== "match" && !ratio && (
        <Segmented
          label="Value"
          showLabel
          size="sm"
          options={TOTAL_OR_PER_MATCH}
          value={options.perMatch}
          onChange={(perMatch) => set({ perMatch })}
        />
      )}
      <Switch
        label="Lobby average"
        checked={options.average}
        onChange={(average) => set({ average })}
      />
      {/* Why something above can't be chosen, or was changed. */}
      <Reasons
        reasons={[
          chosen.axis === "distance" && noDistance
            ? `${noDistance}, so this is match time now`
            : noDistance,
          noTotal,
          noBars,
        ]}
      />
    </>
  )
}

function Reasons({ reasons }: { reasons: (string | undefined)[] }) {
  const said = reasons.filter((reason) => reason !== undefined)
  if (said.length === 0) return null
  return (
    <p role="status" className="basis-full text-caption text-ink-2">
      {said.join(". ")}.
    </p>
  )
}

// A stat, with what it's for (its axis) on the left of the button.
function StatSelect({
  tag,
  value,
  other,
  noData,
  onChange,
}: {
  tag: "X" | "Y" | "Stat"
  value: string
  other?: string // the stat on the other axis, which this one can't also be
  noData?: ReadonlySet<string> // stats there's nothing to draw for
  onChange: (key: string) => void
}) {
  const { label } = getStat(value)
  return (
    <div className="flex">
      <span
        aria-hidden
        className="grid h-ctl-sm min-w-ctl-sm place-items-center rounded-l-ctl bg-[#3a3a3f] px-2 text-control font-bold text-white"
      >
        {tag}
      </span>
      <SearchSelect
        label={`${tag === "Stat" ? "Stat" : `${tag}-axis stat`}: ${label}`}
        size="sm"
        className="w-[156px] rounded-l-none border-l-0"
        items={PLAYER_STATS.map((stat) => ({
          value: stat.key,
          label: stat.label,
          disabledReason:
            stat.key === other
              ? `On ${tag === "X" ? "Y" : "X"}`
              : noData?.has(stat.key)
                ? "No data"
                : undefined,
        }))}
        value={value}
        onSelect={onChange}
        placeholder="Search stats"
        empty="No stat by that name."
      >
        {label}
      </SearchSelect>
    </div>
  )
}

// Which ranks a leaderboard shows: two fields and three shortcuts to fill them.
// A field applies on Enter or on leaving it, not on every key.
function RankFields({
  ranks,
  onChange,
  total,
  lowestFirst,
}: {
  ranks: Range
  onChange: (ranks: Range) => void
  total: number
  lowestFirst: boolean
}) {
  const [draft, setDraft] = useState<{ field: "from" | "to"; text: string } | null>(null)
  const apply = () => {
    if (!draft) return
    const typed = parseInt(draft.text, 10)
    if (!Number.isNaN(typed)) onChange(typedRanks(ranks, draft.field, typed, total))
    setDraft(null)
  }
  const field = (name: "from" | "to", label: string) => (
    <Input
      inputMode="numeric"
      aria-label={label}
      className="h-ctl-sm w-11 px-1 text-center font-num tabular-nums"
      value={draft?.field === name ? draft.text : ranks[name === "from" ? 0 : 1]}
      onChange={(event) =>
        setDraft({ field: name, text: event.target.value.replace(/\D/g, "").slice(0, 3) })
      }
      onFocus={(event) => event.target.select()}
      onBlur={apply}
      onKeyDown={(event) => event.key === "Enter" && apply()}
    />
  )
  // The filters can leave fewer players than the ranks asked for. The fields
  // keep what was typed, for when there are more again.
  const [first, last] = shownRanks(ranks, total)
  const cut = first !== ranks[0] || last !== ranks[1]
  return (
    <div className="flex flex-wrap items-center gap-2 text-control text-ink-2">
      <span aria-hidden>Ranks</span>
      {field("from", "First rank")}
      <span aria-hidden>to</span>
      {field("to", "Last rank")}
      <span className="tabular-nums">
        of {total}
        {cut && `, showing ${first}–${last}`}
      </span>
      <Segmented
        label="Rank shortcuts"
        size="sm"
        options={[5, 10, 20].map((count) => ({
          value: count,
          label: `${lowestFirst ? "Bottom" : "Top"} ${count}`,
        }))}
        value={ranks[0] === 1 ? ranks[1] : 0}
        onChange={(count) => onChange([1, count])}
      />
    </div>
  )
}
