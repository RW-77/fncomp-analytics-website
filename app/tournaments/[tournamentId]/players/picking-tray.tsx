"use client"

import type { ReactNode } from "react"

import { PickedPlayers } from "./picked-players"
import type { PickedPlayer } from "./use-picks"

// Between the toolbar and the table while picking: what's picked, what can be
// added next, and at the right end what the picks lead to (children).
export function PickingTray({
  count,
  hint,
  players,
  names,
  onRemove,
  children,
}: {
  count: string
  hint: string
  players: PickedPlayer[]
  names: ReadonlyMap<string, string>
  onRemove: (id: string) => void
  children: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-7 gap-y-2 border-t border-line px-3.5 py-2">
      <div className="flex min-h-[52px] flex-[1_1_420px] flex-col justify-center gap-1.5 max-sm:min-h-0">
        <p role="status" className="text-control text-ink-2">
          <span className="mr-2.5 font-semibold text-ink">{count}</span>
          {hint}
        </p>
        <PickedPlayers players={players} names={names} onRemove={onRemove} />
      </div>
      {children}
    </div>
  )
}
