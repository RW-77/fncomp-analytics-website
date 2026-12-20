"use client"

import { ChevronDown } from "lucide-react"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

type Item = { id: string; label: string }

interface MatchSelectProps {
  items: Item[]
  selectedIds: string[]
  onSelectionChange: (selectedIds: string[]) => void
}

// Every match starts selected. From "all", picking a match narrows to just
// it; after that, picks add and remove. Removing the last one returns to all.
// Order follows `items`, so the same set always gives the same query.
export function nextSelection(items: Item[], selected: string[], id: string): string[] {
  const all = items.map((item) => item.id)
  if (selected.length === all.length) return [id]
  if (selected.includes(id)) {
    const next = selected.filter((x) => x !== id)
    return next.length > 0 ? next : all
  }
  return all.filter((x) => x === id || selected.includes(x))
}

// "Match 7" → "7", for the grid.
const shortLabel = (label: string) => label.replace(/^Match\s+/i, "")

export function MatchSelect({ items, selectedIds, onSelectionChange }: MatchSelectProps) {
  const allSelected = selectedIds.length === items.length
  // While all are selected only "All matches" shows as on: the matches show
  // off, since picking one narrows to it rather than removing it.
  const isOn = (id: string) => !allSelected && selectedIds.includes(id)
  const pick = (id: string) => onSelectionChange(nextSelection(items, selectedIds, id))
  const selectAll = () => {
    if (!allSelected) onSelectionChange(items.map((item) => item.id))
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[var(--ac-ctl-bg)] px-4 text-[var(--ac-ctl-fg)] outline-none transition-colors hover:bg-[var(--ac-ctl-hover)] focus-visible:ring-2 focus-visible:ring-white/20 data-[state=open]:bg-[var(--ac-ctl-hover)]"
        >
          <span className="text-sm font-semibold">Matches</span>
          {!allSelected && (
            <span className="rounded-[4px] bg-white/[0.08] px-1.5 py-px text-xs font-semibold tabular-nums text-slate-200">
              {selectedIds.length}
            </span>
          )}
          <ChevronDown className="size-4 shrink-0 opacity-70" />
        </button>
      </PopoverTrigger>
      {/* A popover, not a menu, so it stays open while matches are picked:
          a full-width "All matches" over a grid of match numbers. */}
      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-[212px] border-white/[0.08] bg-[var(--panel-raised)] p-2 text-slate-100 shadow-lg shadow-black/40"
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={allSelected}
          onClick={selectAll}
          className={cn(cell(allSelected), "w-full")}
        >
          All matches
        </button>
        <div className="mt-1.5 grid max-h-72 grid-cols-4 gap-1.5 overflow-y-auto">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="checkbox"
              aria-checked={isOn(item.id)}
              aria-label={item.label}
              title={item.label}
              onClick={() => pick(item.id)}
              className={cell(isOn(item.id))}
            >
              {shortLabel(item.label)}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

// A match number or "All matches"; on takes the gold tint of the active tab.
function cell(on: boolean) {
  return cn(
    "h-9 rounded-[4px] text-sm font-medium tabular-nums outline-none transition-colors focus-visible:ring-1 focus-visible:ring-white/30",
    on
      ? "bg-[var(--ac-tab-bg)] text-[var(--ac-tab-fg)] hover:bg-[var(--accent-gold)]/[0.14]"
      : "bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white",
  )
}
