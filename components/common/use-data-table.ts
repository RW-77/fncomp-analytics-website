"use client"
/* eslint-disable react-hooks/incompatible-library */

import { useMemo, useState } from "react"
import {
  type ColumnDef,
  type ColumnFiltersState,
  type ColumnOrderState,
  type RowData,
  type SortingState,
  type VisibilityState,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"
import type { LucideIcon } from "lucide-react"

// Display metadata for a column (label, category, help text, icon). Lives on
// TanStack's `column.meta` — the idiomatic home — and is read by both the
// header and the column-manager drawer.
declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    label: string
    group?: string
    description?: string
    icon?: LucideIcon
    // Flags a derived/composite metric (vs. a raw count) so the header's
    // hover-card adds an "Advanced metric" line.
    advanced?: boolean
    // Fumadocs page explaining this stat, e.g. "/docs/accuracy". When set, the
    // header hover-card becomes a link to it. Omit for stats without a doc page.
    docHref?: string
    // Give this column no fixed width so it absorbs the table's remaining space
    // (used with the table's `fullWidth` mode). Below `lg` its `size` is the
    // least it shrinks to before the table scrolls sideways.
    flex?: boolean
    // Set on stats where a higher value is plainly better: the table's
    // heatmap tints these cells by percentile. Left off where more isn't
    // clearly better (damage received, shots, builds, times rebooted).
    higherIsBetter?: boolean
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface TableMeta<TData extends RowData> {
    // Each row's place under the current sort, by row id, counting the rows a
    // search has hidden.
    ranks?: ReadonlyMap<string, number>
    picking?: TablePicking
  }
}

// Set while the user is choosing rows, and maybe columns, for something: a
// click on one then picks it.
export type TablePicking = {
  rows: ReadonlyMap<string, string> // the picked rows' ids, each with its color
  maxRows: number
  toggleRow: (id: string) => void
  // Left out when only rows can be picked. The headers then sort as usual.
  columns?: {
    picked: string[]
    max: number
    toggle: (id: string) => void
  }
}

// A table's sorting, search and columns (which show, in what order). A page
// calls this itself and passes the result to <DataTable>, <TableSearch> and
// <ColumnManager>, so the state outlives any one of them.
export function useDataTable<TData>({
  data,
  columns,
  getRowId,
  initialSorting = [],
  picking,
}: {
  data: TData[]
  columns: ColumnDef<TData>[]
  getRowId?: (row: TData) => string
  initialSorting?: SortingState
  picking?: TablePicking
}) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting)
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>([])

  // TanStack sorts what a search leaves, so the table below can't say where a
  // row stands among everyone. This one has the same sort and no search.
  const everyone = useReactTable({
    data,
    columns,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    state: { sorting },
  })
  const sorted = everyone.getSortedRowModel().rows
  const ranks = useMemo(() => new Map(sorted.map((row, i) => [row.id, i + 1])), [sorted])

  return useReactTable({
    data,
    columns,
    getRowId,
    meta: { ranks, picking },
    defaultColumn: { size: 76 },
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnFiltersChange: setColumnFilters,
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    state: { sorting, columnFilters, columnVisibility, columnOrder },
  })
}
