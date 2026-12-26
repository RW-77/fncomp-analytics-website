"use client"

import { useRef, useState, type ReactNode } from "react"

import { Flag } from "@/components/common/flag"
import { SearchSelect } from "@/components/ui/search-select"
import { Segmented } from "@/components/ui/segmented"
import type { PlayerRow } from "@/lib/types"
import { cn } from "@/lib/utils"

import { PageBar, useTitle } from "../page-bar"
import { PickedPlayers } from "../picked-players"
import type { Picks } from "../use-picks"
import { GraphImage } from "./graph-image"
import type { Box } from "./label-placement"
import { saveImage } from "./save-image"
import { SIZES, type Fonts, type SizeName } from "./theme"

// What a graph says and how it's drawn in the room it's given.
export type Graph = {
  title: string // until the user writes their own
  subtitle: { base: string; filtered: string | null }
  note: string
  draw: (box: Box) => ReactNode
}

// The page around a graph: Back, title and Save, the options, the graph, and
// the list of players.
export function GraphLayout({
  graph,
  controls,
  isStale,
  picks,
  players,
  detail,
  allPlayers,
  names,
  onBack,
  fonts,
}: {
  graph: Graph
  controls: ReactNode
  isStale: boolean // the graph is behind what's been chosen
  picks: Picks
  players: { most: number; least?: number }
  detail?: (id: string) => ReactNode // beside each player's name
  allPlayers: PlayerRow[] // whoever can be added, by name
  names: ReadonlyMap<string, string>
  onBack: () => void
  fonts: Fonts
}) {
  // A wide image is unreadable at a phone's width, so phones start with tall.
  const [size, setSize] = useState<SizeName>(() => (window.innerWidth < 700 ? "tall" : "wide"))
  const image = useRef<SVGSVGElement>(null)
  const title = useTitle(graph.title)
  const save = async () => {
    if (image.current) await saveImage(image.current, SIZES[size].scale, title.drawn)
  }
  const isFull = picks.players.length >= players.most
  return (
    <>
      <PageBar title={title} onBack={onBack} onSave={save}>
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
      </PageBar>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-3.5 pt-0.5 pb-2.5">
        {controls}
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
            title={title.drawn}
            subtitle={graph.subtitle.base}
            filtered={graph.subtitle.filtered}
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
              {picks.players.length} of {players.most}
            </span>
          </h2>
          <div className="mb-2">
            <PickedPlayers
              stacked
              players={picks.players}
              names={names}
              onRemove={picks.togglePlayer}
              detail={detail}
              minimum={players.least}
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
            {isFull ? `Limit of ${players.most} reached` : "Add player"}
          </SearchSelect>
        </aside>
      </div>
    </>
  )
}
