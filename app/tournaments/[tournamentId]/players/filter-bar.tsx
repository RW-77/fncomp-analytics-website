"use client"

import { SliderRange } from "@/components/common/slider-range"
import { DISTANCE_RANGE, DISTANCE_STEP, TIME_RANGE, TIME_STEP } from "@/lib/stats-query"

import { MatchSelect } from "./match-select"
import type { Filters } from "./use-player-stats"

// The match, distance and time filters, above the table: one left-aligned row,
// the Matches button level with the two sliders. On a phone, Matches takes its
// own row so the sliders are wide enough to drag.
export function FilterBar({
  matches,
  filters,
  onChange,
  failed,
}: {
  matches: { id: string; label: string }[]
  filters: Filters
  onChange: (change: Partial<Filters>) => void
  failed: boolean // the last change's numbers didn't load
}) {
  return (
    <div className="flex flex-wrap items-end gap-x-3 gap-y-2 py-2">
      <div className="max-sm:w-full">
        <MatchSelect
          items={matches}
          selectedIds={filters.matches}
          onSelectionChange={(matches) => onChange({ matches })}
        />
      </div>

      <div className="w-[190px] max-sm:w-0 max-sm:flex-1">
        <SliderRange
          label="Distance"
          value={filters.distance}
          onValueChange={(distance) => onChange({ distance })}
          min={DISTANCE_RANGE[0]}
          max={DISTANCE_RANGE[1]}
          step={DISTANCE_STEP}
          unit="m"
        />
      </div>

      <div className="w-[190px] max-sm:w-0 max-sm:flex-1">
        <SliderRange
          label="Time window"
          value={filters.time}
          onValueChange={(time) => onChange({ time })}
          min={TIME_RANGE[0]}
          max={TIME_RANGE[1]}
          step={TIME_STEP}
          unit="min"
        />
      </div>

      {failed && (
        <p role="alert" className="text-control text-[#ff9d8f] sm:self-center">
          Couldn’t load these filters. The numbers are from before the change.
        </p>
      )}
    </div>
  )
}
