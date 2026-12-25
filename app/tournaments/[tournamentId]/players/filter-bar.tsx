"use client"

import { SliderRange } from "@/components/common/slider-range"
import { DISTANCE_RANGE, DISTANCE_STEP, TIME_RANGE, TIME_STEP } from "@/lib/stats-query"

import { MatchSelect } from "./match-select"
import type { Filters } from "./use-player-stats"

// The match, distance and time filters, above the table. One left-aligned row
// from lg up, with the Matches button and the two slider tracks on one
// baseline.
export function FilterBar({
  matches,
  filters,
  onChange,
}: {
  matches: { id: string; label: string }[]
  filters: Filters
  onChange: (change: Partial<Filters>) => void
}) {
  return (
    <div className="mb-2.5 flex flex-col gap-3 lg:flex-row lg:items-end">
      <div className="w-full lg:w-40 lg:shrink-0">
        <MatchSelect
          items={matches}
          selectedIds={filters.matches}
          onSelectionChange={(matches) => onChange({ matches })}
        />
      </div>

      <div className="w-full lg:w-56 lg:shrink-0">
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

      <div className="w-full lg:w-56 lg:shrink-0">
        <SliderRange
          label="Time Window"
          value={filters.time}
          onValueChange={(time) => onChange({ time })}
          min={TIME_RANGE[0]}
          max={TIME_RANGE[1]}
          step={TIME_STEP}
          unit="min"
        />
      </div>
    </div>
  )
}
