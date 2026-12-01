"use client"

import { useRef, useState } from "react"
import { ChevronDown, Filter } from "lucide-react"
import { useDebouncedCallback } from "use-debounce"

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/common/data-table"
import { SliderRange } from "@/components/common/slider-range"
import { DISTANCE_RANGE, DISTANCE_STEP, TIME_RANGE, TIME_STEP, statsQueryString } from "@/lib/stats-query"
import type { DaySelection } from "@/lib/tournaments"

import { columns, PlayerRow } from "./columns"

type CheckboxItem = {
  id: string
  label: string
}

interface DropDownMenuCheckboxesProps {
  title: string
  items: CheckboxItem[]
  selectedIds: string[]
  onSelectionChange: (selectedIds: string[]) => void
}

function formatFilterCount(selectedCount: number, totalCount: number) {
  return selectedCount === totalCount
    ? `All ${totalCount} selected`
    : `${selectedCount} of ${totalCount} selected`
}

export function DropdownMenuCheckboxes({
  title,
  items,
  selectedIds,
  onSelectionChange,
}: DropDownMenuCheckboxesProps) {
  const handleCheckedChange = (itemId: string, checked: boolean) => {
    if (checked) {
      onSelectionChange([...selectedIds, itemId])
    } else {
      onSelectionChange(selectedIds.filter((id) => id !== itemId))
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="flex h-11 w-full items-center justify-center gap-2 rounded-md border-0 bg-[var(--accent-gold)] px-4 shadow-none hover:bg-[var(--accent-gold-strong)] dark:bg-[var(--accent-gold)] dark:hover:bg-[var(--accent-gold-strong)]"
        >
          <Filter className="size-3.5 shrink-0 text-[var(--accent-gold-fg)]/70" />
          <span className="text-sm font-semibold text-[var(--accent-gold-fg)]">{title}</span>
          <ChevronDown className="size-4 shrink-0 text-[var(--accent-gold-fg)]/70" />
        </Button>
      </DropdownMenuTrigger>
      {/* Opens as an overlay so expanding the list never grows the page height. */}
      <DropdownMenuContent
        align="start"
        className="w-72 border-white/[0.08] bg-[#1f2c49] text-slate-100"
      >
        <DropdownMenuLabel className="text-xs font-medium text-slate-300">
          {formatFilterCount(selectedIds.length, items.length)}
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-white/[0.08]" />
        {items.map((item) => (
          <DropdownMenuCheckboxItem
            key={item.id}
            checked={selectedIds.includes(item.id)}
            className="py-2 text-sm text-slate-200 focus:bg-white/[0.06] focus:text-white"
            onCheckedChange={(checked) => handleCheckedChange(item.id, checked)}
          >
            {item.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

interface Props {
  tournamentId: string
  region: string | null
  day: DaySelection | null
  matches: Array<{ id: string; label: string }>
  weapons: Array<{ id: string; label: string }>
  initialData: PlayerRow[]
}

export default function TournamentStatsClient({ tournamentId, region, day, matches, initialData }: Props) {
  const allMatches = matches.map((match) => match.id)
  const [selectedMatches, setSelectedMatches] = useState<string[]>(allMatches)
  const [distanceRange, setDistanceRange] = useState<[number, number]>(DISTANCE_RANGE)
  const [timeRange, setTimeRange] = useState<[number, number]>(TIME_RANGE)
  const [data, setData] = useState<PlayerRow[]>(initialData)
  // Only the latest request's rows are shown, however the responses arrive.
  const latestRequest = useRef(0)

  const fetchData = async (
    newMatches: string[],
    newDistance: [number, number],
    newTime: [number, number]
  ) => {
    const request = ++latestRequest.current
    const query = statsQueryString(
      { tournamentId, region, day, matches: newMatches, distance: newDistance, time: newTime },
      allMatches
    )
    try {
      const response = await fetch(`/api/stats?${query}`)
      if (!response.ok) throw new Error(`/api/stats failed: ${response.status}`)
      const rows: PlayerRow[] = await response.json()
      if (request === latestRequest.current) setData(rows)
    } catch (err) {
      console.error(err)
    }
  }

  const handleMatchesChange = (newMatches: string[]) => {
    setSelectedMatches(newMatches)
    fetchData(newMatches, distanceRange, timeRange)
  }

  const debouncedFetchDistance = useDebouncedCallback((newDistance: [number, number]) => {
    fetchData(selectedMatches, newDistance, timeRange)
  }, 300)

  const debouncedFetchTime = useDebouncedCallback((newTime: [number, number]) => {
    fetchData(selectedMatches, distanceRange, newTime)
  }, 300)

  const handleDistanceChange = (newDistance: [number, number]) => {
    setDistanceRange(newDistance)
    debouncedFetchDistance(newDistance)
  }

  const handleTimeChange = (newTime: [number, number]) => {
    setTimeRange(newTime)
    debouncedFetchTime(newTime)
  }

  // Floating primary filters — all on one horizontal row (lg+), fixed-size and
  // left-aligned so they don't span the table width. Bottoms align so the
  // Matches pill and the two slider tracks share a baseline.
  const filters = (
    <div className="mb-2.5 flex flex-col gap-3 lg:flex-row lg:items-end">
      <div className="w-full lg:w-40 lg:shrink-0">
        <DropdownMenuCheckboxes
          title="Matches"
          items={matches}
          selectedIds={selectedMatches}
          onSelectionChange={handleMatchesChange}
        />
      </div>

      <div className="w-full lg:w-64 lg:shrink-0">
        <SliderRange
          label="Distance"
          value={distanceRange}
          onValueChange={handleDistanceChange}
          min={DISTANCE_RANGE[0]}
          max={DISTANCE_RANGE[1]}
          step={DISTANCE_STEP}
          unit="m"
        />
      </div>

      <div className="w-full lg:w-64 lg:shrink-0">
        <SliderRange
          label="Time Window"
          value={timeRange}
          onValueChange={handleTimeChange}
          min={TIME_RANGE[0]}
          max={TIME_RANGE[1]}
          step={TIME_STEP}
          unit="min"
        />
      </div>
    </div>
  )

  return (
    <>
      {filters}
      <DataTable
        columns={columns}
        data={data}
        label="Player Stats"
        initialSorting={[{ id: "eliminations", desc: true }]}
      />
    </>
  )
}
