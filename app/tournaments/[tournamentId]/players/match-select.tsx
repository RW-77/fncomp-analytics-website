"use client"

import { ChevronDown } from "lucide-react"

import { Button } from "@/components/ui/button"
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
        <Button className="border-transparent bg-lifted aria-expanded:bg-raised">
          Matches
          <span className="font-num text-[12.5px] font-medium text-ink-2 tabular-nums">
            {allSelected
              ? "All"
              : selectedIds.length === 1
                ? shortLabel(items.find((item) => item.id === selectedIds[0])?.label ?? "1")
                : `${selectedIds.length} of ${items.length}`}
          </span>
          <ChevronDown className="size-3.5 text-ink-2" />
        </Button>
      </PopoverTrigger>
      {/* A popover, not a menu, so it stays open while matches are picked:
          a full-width "All matches" over a grid of match numbers. */}
      <PopoverContent
        align="start"
        sideOffset={4}
        className="w-[212px] rounded-ctl border-edge bg-raised p-1.5 text-ink shadow-none"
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
        <div className="mt-1 grid max-h-72 grid-cols-4 gap-1 overflow-y-auto">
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
    "h-8 cursor-pointer rounded-[3px] text-control font-medium tabular-nums outline-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white",
    on ? "bg-gold/20 text-gold hover:bg-gold/25" : "bg-white/5 text-ink hover:bg-white/10",
  )
}
