"use client"

import type { ReactNode } from "react"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"

import { colorOf, type PickedPlayer } from "./use-picks"

// The picked players, each with its color and a button to remove it.
export function PickedPlayers({
  players,
  names,
  onRemove,
  detail,
  stacked = false,
  minimum = 0,
}: {
  players: PickedPlayer[]
  names: ReadonlyMap<string, string>
  onRemove: (id: string) => void
  detail?: (id: string) => ReactNode // at the end of each one's line
  stacked?: boolean // one to a line
  minimum?: number // how many have to stay
}) {
  if (players.length === 0) return null
  return (
    <ul className={cn("flex flex-wrap gap-x-3.5 gap-y-[3px]", stacked && "flex-col gap-0")}>
      {players.map((player) => {
        const name = names.get(player.id) ?? "Unknown"
        return (
          <li
            key={player.id}
            className={cn(
              "flex min-w-0 items-center gap-1.5 text-control font-medium",
              stacked && "h-7",
            )}
          >
            <span
              aria-hidden
              className="size-[9px] shrink-0 rounded-[2px]"
              style={{ background: colorOf(player) }}
            />
            <span className={cn("truncate font-title", stacked && "flex-1")}>{name}</span>
            {detail && (
              <span className="font-num text-[12.5px] tabular-nums">{detail(player.id)}</span>
            )}
            {players.length > minimum && (
              <button
                type="button"
                aria-label={`Remove ${name}`}
                onClick={() => onRemove(player.id)}
                className="-my-1 -mr-1 cursor-pointer rounded-[3px] p-1 text-ink-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-white"
              >
                <X className="size-3" strokeWidth={2.5} />
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
