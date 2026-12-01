"use client"
/* eslint-disable react-hooks/incompatible-library */

import * as React from "react"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import {
  ColumnDef,
  ColumnFiltersState,
  ColumnOrderState,
  Row,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"

import { ColumnManager } from "@/components/common/column-manager"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { cn } from "@/lib/utils"

type DataTableRowProps<TData> = {
  row: Row<TData>
  isSelected: boolean
  // Signature of the current visible-column layout (ids in order). A column
  // reorder or visibility change leaves the `row` reference untouched (the row
  // model memoizes only on data/sorting), so the memo comparator below can't see
  // it from `row` alone — without this, the body would keep the OLD column order
  // while the header moved, swapping columns visually. The comparator reads it so
  // the row re-renders whenever the layout changes.
  columnSig: string
  onRowClick?: (row: TData) => void
  staleColumns?: ReadonlySet<string>
  flash?: CellFlash
}

// Cells whose value changed in the latest data, as `${rowId}:${columnId}`.
// `version` goes up with each new set, so a cell that changes again replays
// its flash.
export type CellFlash = { version: number; cells: ReadonlySet<string> }

function DataTableRowImpl<TData>({
  row,
  isSelected,
  onRowClick,
  staleColumns,
  flash,
}: DataTableRowProps<TData>) {
  return (
    <TableRow
      data-state={row.getIsSelected() && "selected"}
      onClick={onRowClick ? () => onRowClick(row.original) : undefined}
      className={cn(
        "border-white/[0.05] hover:bg-white/[0.03]",
        onRowClick && "cursor-pointer",
        isSelected && "bg-[var(--accent-gold)]/[0.10] hover:bg-[var(--accent-gold)]/[0.14]",
      )}
    >
      {row.getVisibleCells().map((cell) => {
        const flashed = flash?.cells.has(`${row.id}:${cell.column.id}`)
        return (
          <TableCell
            // A new key remounts the cell, which restarts its flash.
            key={flashed ? `${cell.id}@${flash!.version}` : cell.id}
            className={cn(
              "truncate px-2 py-2.5 text-sm text-slate-300 transition-opacity duration-200 first:pl-4 last:pr-4",
              staleColumns?.has(cell.column.id) && "opacity-45",
              flashed && "stat-flash",
            )}
          >
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </TableCell>
        )
      })}
    </TableRow>
  )
}

// Explicit comparator spells out the full set of inputs a row's render depends
// on: its data (`row`, a stable reference — see `columnSig`), selection state,
// column layout, and click handler. A selection change then re-renders only the
// rows whose `isSelected` flipped (provided `onRowClick` is referentially stable
// — see the leaderboard call site), while a column reorder/hide re-renders all
// rows via `columnSig`. React.memo erases the generic call signature, so cast it
// back to the original generic function type (TData still infers at each call).
const DataTableRow = React.memo(
  DataTableRowImpl,
  (prev, next) =>
    prev.row === next.row &&
    prev.isSelected === next.isSelected &&
    prev.columnSig === next.columnSig &&
    prev.onRowClick === next.onRowClick &&
    prev.staleColumns === next.staleColumns &&
    prev.flash === next.flash,
) as typeof DataTableRowImpl

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  initialSorting?: SortingState
  label?: string
  showResultsCount?: boolean
  searchColumnId?: string
  searchPlaceholder?: string
  showColumnManager?: boolean
  fullWidth?: boolean
  // Fill the parent's height and let the row area scroll within it, instead of
  // the default self-sizing card capped at max-h-[72vh]. Used where the table
  // shares a fixed-height row with a sibling (see the leaderboard).
  fillHeight?: boolean
  getRowId?: (row: TData) => string
  selectedRowId?: string
  onRowClick?: (row: TData) => void
  // Column ids whose values are out of date while new data loads: their cells
  // dim and a gold line sweeps under their headers. Pass a stable Set (the
  // rows are memoized on it).
  staleColumns?: ReadonlySet<string>
  flash?: CellFlash
}

export function DataTable<TData, TValue>({
  columns,
  data,
  initialSorting = [],
  label,
  showResultsCount = true,
  searchColumnId = "player",
  searchPlaceholder = "Search players...",
  showColumnManager = true,
  fullWidth = false,
  fillHeight = false,
  getRowId,
  selectedRowId,
  onRowClick,
  staleColumns,
  flash,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>(initialSorting)
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [columnOrder, setColumnOrder] = React.useState<ColumnOrderState>([])

  const table = useReactTable({
    data,
    columns,
    getRowId,
    defaultColumn: { size: 88 },
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnFiltersChange: setColumnFilters,
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      columnOrder,
    },
  })

  const rowCount = table.getFilteredRowModel().rows.length

  // Layout signature passed to each (memoized) row so a column reorder or
  // visibility change forces the body to re-render in step with the header.
  const columnSig = table
    .getVisibleLeafColumns()
    .map((c) => c.id)
    .join(",")

  return (
    <div
      className={cn(
        "overflow-hidden rounded-md bg-[var(--panel)]",
        fillHeight && "lg:flex lg:h-full lg:min-h-0 lg:flex-col",
      )}
    >
      <div className="flex flex-col gap-3 border-b border-white/[0.06] px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          {(label || showResultsCount) && (
            <div className="min-w-[112px]">
              {label && (
                <div className="text-[11px] font-medium uppercase tracking-[0.2em] text-slate-500">
                  {label}
                </div>
              )}
              {showResultsCount && (
                <div className={`text-sm text-slate-300${label ? " mt-1" : ""}`}>
                  <span className="font-semibold text-white tabular-nums">{rowCount}</span> results
                </div>
              )}
            </div>
          )}

          <Input
            placeholder={searchPlaceholder}
            value={(table.getColumn(searchColumnId)?.getFilterValue() as string) ?? ""}
            onChange={(event) =>
              table.getColumn(searchColumnId)?.setFilterValue(event.target.value)
            }
            className="h-9 max-w-md border-white/[0.08] bg-[var(--panel-raised)] text-slate-100 placeholder:text-slate-500 shadow-none focus-visible:border-sky-400/30 focus-visible:ring-sky-400/15"
          />
        </div>

        {showColumnManager && <ColumnManager table={table} />}
      </div>

      <Table
        aria-busy={staleColumns !== undefined && staleColumns.size > 0}
        className={cn("table-fixed", fullWidth ? "w-full" : "w-auto")}
        containerClassName={cn(
          "max-h-[72vh] overflow-y-auto",
          fillHeight && "lg:max-h-none lg:min-h-0 lg:flex-1",
        )}
      >
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="border-white/[0.06] hover:bg-transparent">
              {headerGroup.headers.map((header) => {
                const meta = header.column.columnDef.meta
                const headerEl = header.isPlaceholder
                  ? null
                  : flexRender(header.column.columnDef.header, header.getContext())
                const description = header.isPlaceholder ? undefined : meta?.description

                // Shared card body (title + description + optional advanced note),
                // reused whether or not the card links out to docs.
                const cardBody = description ? (
                  <>
                    <p className="text-sm font-semibold text-white">{meta?.label}</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-300 [text-wrap:wrap]">
                      {description}
                    </p>
                    {meta?.advanced ? (
                      <p className="mt-2 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-[var(--accent-gold)]">
                        <span aria-hidden>*</span> Advanced metric
                      </p>
                    ) : null}
                  </>
                ) : null

                return (
                  <TableHead
                    key={header.id}
                    style={meta?.flex ? undefined : { width: header.getSize() }}
                    className="sticky top-0 z-10 border-b border-white/[0.06] bg-[var(--panel-raised)]/95 px-2 py-1 align-middle backdrop-blur supports-[backdrop-filter]:bg-[var(--panel-raised)]/85 first:pl-4 last:pr-4"
                  >
                    {description ? (
                      <HoverCard>
                        <HoverCardTrigger asChild>
                          <span className="inline-flex">{headerEl}</span>
                        </HoverCardTrigger>
                        <HoverCardContent
                          side="top"
                          className="max-w-xs rounded-lg border border-white/[0.08] bg-[#0f1729] p-0 text-left text-slate-300 shadow-xl"
                        >
                          {meta?.docHref ? (
                            <Link
                              href={meta.docHref}
                              className="block rounded-lg p-4 transition-colors hover:bg-white/[0.04] focus-visible:bg-white/[0.04] focus-visible:outline-none"
                            >
                              {cardBody}
                              <p className="mt-2 flex items-center gap-1 text-xs font-medium text-sky-400">
                                View documentation
                                <ArrowUpRight className="size-3.5" />
                              </p>
                            </Link>
                          ) : (
                            <div className="p-4">
                              {cardBody}
                              <p className="mt-2 text-xs text-slate-500 italic">Click to sort</p>
                            </div>
                          )}
                        </HoverCardContent>
                      </HoverCard>
                    ) : (
                      headerEl
                    )}
                    {staleColumns?.has(header.column.id) && (
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-x-2 bottom-0 h-0.5 overflow-hidden"
                      >
                        <span className="stat-loading-bar absolute inset-y-0 w-2/5 rounded-full bg-[var(--accent-gold)]" />
                      </span>
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>

        <TableBody>
          {table.getRowModel().rows?.length ? (
            table
              .getRowModel()
              .rows.map((row) => (
                <DataTableRow
                  key={row.id}
                  row={row}
                  isSelected={selectedRowId !== undefined && row.id === selectedRowId}
                  columnSig={columnSig}
                  onRowClick={onRowClick}
                  staleColumns={staleColumns}
                  flash={flash}
                />
              ))
          ) : (
            <TableRow className="border-white/[0.05] hover:bg-transparent">
              <TableCell
                colSpan={columns.length}
                className="h-24 px-4 text-center text-sm text-slate-400"
              >
                No results.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}
