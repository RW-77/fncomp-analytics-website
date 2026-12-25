"use client"

import { useMemo, useRef, useState, type ReactNode } from "react"
import { Plus, X } from "lucide-react"

import { Flag } from "@/components/common/flag"
import { PopoverAnchor } from "@/components/ui/popover"
import { SearchSelect } from "@/components/ui/search-select"
import { Segmented } from "@/components/ui/segmented"
import { Switch } from "@/components/ui/switch"
import type { PlayerRow } from "@/lib/types"
import { cn } from "@/lib/utils"

import type { Dataset } from "../graph/math"
import { saveImage } from "../graph/save-image"
import { subtitle, type Scope } from "../graph/text"
import type { Fonts } from "../graph/theme"
import { useGraphFonts } from "../graph/use-graph-fonts"
import { PageBar, useTitle } from "../page-bar"
import { getStat, PLAYER_STATS } from "../stats"
import { colorOf, MAX_COMPARED, MIN_COMPARED, type Picks } from "../use-picks"
import type { Filters } from "../use-player-stats"
import { CompareImage } from "./compare-image"
import {
  EDGE,
  HEADER_HEIGHT,
  layOutComparison,
  PLAYER_WIDTH,
  STAT_WIDTH,
  wrapNote,
  type CompareOptions,
} from "./compare-layout"
import { compareStat } from "./math"
import { useFlags } from "./use-flags"

const FIRST_STATS = [
  "eliminations",
  "damageDealt",
  "damageReceived",
  "damageRatio",
  "damageContribution",
  "shotsTaken",
  "shotAttempts",
  "accuracy",
  "timeAlive",
]

type ComparePageProps = {
  scope: Scope
  rows: PlayerRow[]
  shownFilters: Filters // the ones `rows` were worked out for
  isStale: boolean // new rows are loading
  picks: Picks
  options: CompareOptions
  onOptionsChange: (options: CompareOptions) => void
  allPlayers: PlayerRow[] // whoever can be added, by name
  names: ReadonlyMap<string, string>
  onBack: () => void
}

// In the table's place once 2 to 5 players are picked to compare.
export default function ComparePage(props: ComparePageProps) {
  const root = useRef<HTMLDivElement>(null)
  const letters = useMemo(
    () => [...new Set([...props.names.values()].join(""))].join(""),
    [props.names],
  )
  const fonts = useGraphFonts(root, letters)
  return (
    <div ref={root} className="min-h-[600px]">
      {fonts && <LoadedComparePage {...props} fonts={fonts} />}
    </div>
  )
}

function LoadedComparePage({
  scope,
  rows,
  shownFilters,
  isStale,
  picks,
  options,
  onOptionsChange,
  allPlayers,
  names,
  onBack,
  fonts,
}: ComparePageProps & { fonts: Fonts }) {
  // Not kept with the options, so each visit starts from these.
  const [stats, setStats] = useState(FIRST_STATS)
  const image = useRef<SVGSVGElement>(null)
  const title = useTitle("Player comparison")
  const set = (change: Partial<CompareOptions>) => onOptionsChange({ ...options, ...change })

  const data = useMemo<Dataset>(
    () => ({ rows, matches: shownFilters.matches.length }),
    [rows, shownFilters],
  )
  const countries = useMemo(
    () => new Map(allPlayers.map((row) => [row.epicId, row.country ?? null])),
    [allPlayers],
  )
  const ids = picks.players.map((player) => player.id)
  const flags = useFlags(ids.map((id) => countries.get(id) ?? null))
  const players = picks.players.map((player) => ({
    id: player.id,
    name: names.get(player.id) ?? "Unknown",
    color: colorOf(player),
    flag: flags.get(countries.get(player.id) ?? null),
  }))
  const shown = stats.map(getStat)
  const compared = shown.map((stat) => ({
    stat,
    cells: compareStat(data, stat, ids, options.perMatch),
  }))

  const { base, filtered } = subtitle(scope, shownFilters, shown)
  const layout = layOutComparison({
    title: title.drawn,
    subtitle: options.perMatch ? `${base}, average per match` : base,
    filtered,
    players: players.length,
    stats: stats.length,
    options,
    fonts,
  })
  const drawing = {
    layout,
    title: title.drawn,
    players,
    rows: compared,
    options,
    fonts,
  }
  const note = options.view === "bars" ? barsNote(stats) : ""
  const missing = PLAYER_STATS.filter((stat) => !stats.includes(stat.key))
  const canAddPlayer = players.length < MAX_COMPARED

  const save = async () => {
    if (!image.current) return
    // "Player comparison" says little as a file name; who is in it says more.
    const name = title.isCustom ? title.drawn : players.map((player) => player.name).join(" vs ")
    await saveImage(image.current, 2, name)
  }

  return (
    <>
      <PageBar title={title} onBack={onBack} onSave={save} />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-3.5 pt-0.5 pb-2.5">
        <Segmented
          label="View"
          showLabel
          size="sm"
          options={[
            { value: "table", label: "Table" },
            { value: "bars", label: "Bars" },
          ]}
          value={options.view}
          onChange={(view) => set({ view })}
        />
        <Segmented
          label="Value"
          showLabel
          size="sm"
          options={[
            { value: false, label: "Total" },
            { value: true, label: "Per match" },
          ]}
          value={options.perMatch}
          onChange={(perMatch) => set({ perMatch })}
        />
        <Switch label="Highlight best" checked={options.best} onChange={(best) => set({ best })} />
        <Switch label="Show ranks" checked={options.ranks} onChange={(ranks) => set({ ranks })} />
        {stats.join() !== FIRST_STATS.join() && (
          <button
            type="button"
            onClick={() => setStats(FIRST_STATS)}
            className="cursor-pointer text-control whitespace-nowrap text-ink-2 underline hover:text-ink focus-visible:outline-2 focus-visible:outline-white"
          >
            Reset stats
          </button>
        )}
      </div>

      <div className="overflow-x-auto border-t border-line pb-[22px]">
        {/* The drawing, with the controls laid over it as HTML, so none can end
            up in the saved image. */}
        <div
          className="relative"
          style={{ width: layout.width + (canAddPlayer ? PLAYER_WIDTH : 0) }}
        >
          <div
            aria-busy={isStale}
            className={cn("transition-opacity duration-200", isStale && "opacity-50")}
          >
            <CompareImage {...drawing} />
          </div>
          {players.length > MIN_COMPARED &&
            players.map((player, i) => (
              <div
                key={player.id}
                className="group absolute"
                style={{
                  left: layout.playerX(i),
                  top: layout.headerY,
                  width: PLAYER_WIDTH,
                  height: HEADER_HEIGHT,
                }}
              >
                <RemoveButton
                  label={`Remove ${player.name}`}
                  className="right-0.5"
                  onClick={() => picks.togglePlayer(player.id)}
                />
              </div>
            ))}
          {shown.map((stat, i) => (
            <div
              key={stat.key}
              className="group absolute hover:bg-white/3"
              style={{
                left: EDGE,
                top: layout.rowsY + i * layout.rowHeight,
                width: layout.width - EDGE * 2,
                height: layout.rowHeight - 1,
              }}
            >
              {stats.length > 1 && (
                <RemoveButton
                  label={`Remove ${stat.label}`}
                  style={{ left: STAT_WIDTH - 36 }}
                  onClick={() => setStats(stats.filter((key) => key !== stat.key))}
                />
              )}
            </div>
          ))}
          {canAddPlayer && (
            <AddPlayer
              layout={layout}
              stats={stats.length}
              players={allPlayers.filter((row) => !ids.includes(row.epicId))}
              onAdd={picks.togglePlayer}
            />
          )}
          {missing.length > 0 && (
            <AddStat
              players={players.length}
              missing={missing.map((stat) => ({ value: stat.key, label: stat.label }))}
              onAdd={(key) => setStats((stats) => [...stats, key])}
            />
          )}
        </div>
        {note && <p className="px-7 pt-3.5 text-caption text-ink-2">{note}</p>}
      </div>

      {/* What Save reads: drawn, as text can only be placed once it is, but out
          of sight. */}
      <div aria-hidden className="pointer-events-none invisible fixed top-0 left-0">
        <CompareImage {...drawing} ref={image} notes={wrapNote(note, layout.width, fonts)} />
      </div>
    </>
  )
}

function barsNote(stats: string[]): string {
  const flipped = stats.map(getStat).filter((stat) => stat.lowerIsBetter)
  return [
    "Bars show each player’s percentile in the lobby. The dashed line is the median.",
    ...flipped.map((stat) => `For ${stat.label}, lower is better.`),
  ].join(" ")
}

// Shown while its row or column is pointed at, or always where nothing can be.
function RemoveButton({
  label,
  className,
  ...button
}: { label: string } & Pick<React.ComponentProps<"button">, "className" | "style" | "onClick">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...button}
      className={cn(
        "absolute top-1/2 grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded-ctl bg-[#3a3a41] text-ink opacity-0 group-hover:opacity-100 hover:bg-[#55555e] focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white [@media(hover:none)]:opacity-75",
        className,
      )}
    >
      <X className="size-3" strokeWidth={2.5} />
    </button>
  )
}

const ghost =
  "flex cursor-pointer text-sm font-semibold text-ink-2 outline-none hover:bg-white/4 hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white data-[state=open]:bg-white/4 data-[state=open]:text-ink"
const ghostCell = "flex items-center gap-1.5 border-dashed border-[#4c4c54]"

// An empty column after the last player, dotted: where the next would go.
function AddPlayer({
  layout,
  stats,
  players,
  onAdd,
}: {
  layout: ReturnType<typeof layOutComparison>
  stats: number
  players: PlayerRow[]
  onAdd: (id: string) => void
}) {
  return (
    <div className="absolute" style={{ left: layout.width - EDGE, top: layout.headerY }}>
      <SearchSelect
        label="Add player"
        items={players.map((row) => ({
          value: row.epicId,
          label: row.player,
          icon: <Flag token={row.country} className="shrink-0 text-[13px]" />,
        }))}
        onSelect={onAdd}
        placeholder="Search players"
        empty="No player by that name."
        trigger={
          <button type="button" className={cn(ghost, "flex-col")} style={{ width: PLAYER_WIDTH }}>
            <PopoverAnchor asChild>
              <span
                className={cn(ghostCell, "w-full justify-center border")}
                style={{ height: HEADER_HEIGHT }}
              >
                <GhostLabel>Add player</GhostLabel>
              </span>
            </PopoverAnchor>
            {Array.from({ length: stats }, (_, i) => (
              <span
                key={i}
                className={cn(ghostCell, "w-full border-r border-b")}
                style={{ height: layout.rowHeight }}
              />
            ))}
          </button>
        }
      />
    </div>
  )
}

// An empty row after the last stat, the same way.
function AddStat({
  players,
  missing,
  onAdd,
}: {
  players: number
  missing: { value: string; label: string }[]
  onAdd: (key: string) => void
}) {
  return (
    <SearchSelect
      label="Add stat"
      items={missing}
      onSelect={onAdd}
      placeholder="Search stats"
      empty="No stat by that name."
      keepOpen
      trigger={
        <button type="button" className={cn(ghost, "h-12")} style={{ marginLeft: EDGE }}>
          <span
            className={cn(ghostCell, "h-full border-x border-b pl-2")}
            style={{ width: STAT_WIDTH }}
          >
            <GhostLabel>Add stat</GhostLabel>
          </span>
          {Array.from({ length: players }, (_, i) => (
            <span
              key={i}
              className={cn(ghostCell, "h-full border-r border-b")}
              style={{ width: PLAYER_WIDTH }}
            />
          ))}
        </button>
      }
    />
  )
}

const GhostLabel = ({ children }: { children: ReactNode }) => (
  <>
    <Plus aria-hidden className="size-4" />
    {children}
  </>
)
