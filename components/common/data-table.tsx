"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import {
  type ColumnDef,
  type Row,
  type Table as TableState,
  flexRender,
} from "@tanstack/react-table"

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
  columnStats?: ColumnStats
}

// Cells whose value changed in the latest data, as `${rowId}:${columnId}`.
// `version` goes up with each new set, so a cell that changes again replays
// its flash.
export type CellFlash = { version: number; cells: ReadonlySet<string> }

// The heatmap (players table). Per column whose meta.higherIsBetter is set:
// its values ascending, for each cell's percentile, and the value that makes
// the top 5%. Each such cell carries data-hl, a --pct (0–1) style var, and
// data-top when it's in the top 5%; the tint itself is CSS (.players-table
// in globals.css), shown only while the table's heatmap toggle is on.
type ColumnStat = { ascending: number[]; topCut: number }
type ColumnStats = ReadonlyMap<string, ColumnStat>
const TOP_SHARE = 0.05

function computeColumnStats<TData>(
  data: TData[],
  columns: ColumnDef<TData, unknown>[],
): ColumnStats {
  const stats = new Map<string, ColumnStat>()
  for (const column of columns) {
    if (!column.meta?.higherIsBetter || !("accessorKey" in column)) continue
    const key = String(column.accessorKey)
    const ascending = data
      .map((row) => (row as Record<string, unknown>)[key])
      .filter((v): v is number => typeof v === "number" && !Number.isNaN(v))
      .sort((a, b) => a - b)
    // Too few players for a percentile to mean much.
    if (ascending.length < 10) continue
    const cut = ascending[ascending.length - Math.ceil(ascending.length * TOP_SHARE)]
    // A cut no higher than the minimum would mark the whole pack (a column of
    // mostly zeros), so then nobody is "top".
    stats.set(key, { ascending, topCut: cut > ascending[0] ? cut : Infinity })
  }
  return stats
}

// Share of the column's values below this one (ties count half), 0–1.
function percentile(ascending: number[], value: number) {
  let below = 0
  let equal = 0
  for (const v of ascending) {
    if (v < value) below++
    else if (v === value) equal++
    else break
  }
  return (below + equal / 2) / ascending.length
}

function heatAttrs(stat: ColumnStat | undefined, value: unknown) {
  if (!stat || typeof value !== "number") return undefined
  return {
    "data-hl": "",
    "data-top": value >= stat.topCut ? "" : undefined,
    style: { "--pct": percentile(stat.ascending, value).toFixed(3) } as React.CSSProperties,
  }
}

function DataTableRowImpl<TData>({
  row,
  isSelected,
  onRowClick,
  staleColumns,
  flash,
  columnStats,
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
        const heat = heatAttrs(columnStats?.get(cell.column.id), cell.getValue())
        return (
          <TableCell
            {...heat}
            // A new key remounts the cell, which restarts its flash.
            key={flashed ? `${cell.id}@${flash!.version}` : cell.id}
            className={cn(
              "truncate px-2 py-[var(--tbl-row-py,10px)] text-[length:var(--tbl-cell-size,14px)] text-slate-300 transition-opacity duration-200 [font-family:var(--tbl-cell-font,inherit)] first:pl-4 last:pr-4",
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
    prev.flash === next.flash &&
    prev.columnStats === next.columnStats,
) as typeof DataTableRowImpl

// The table itself: headers over rows that scroll inside their own box. Its
// sort, search and columns come from the page's useDataTable, and the page
// draws the panel around it and anything above it (see TableToolbar).
export function DataTable<TData>({
  table,
  fullWidth = false,
  fillHeight = false,
  selectedRowId,
  onRowClick,
  staleColumns,
  flash,
}: {
  table: TableState<TData>
  fullWidth?: boolean
  // Fill the parent's height and let the row area scroll within it, instead of
  // the default self-sizing box capped at max-h-[72vh]. Used where the table
  // shares a fixed-height row with a sibling (see the leaderboard).
  fillHeight?: boolean
  selectedRowId?: string
  onRowClick?: (row: TData) => void
  // Column ids whose values are out of date while new data loads: their cells
  // dim and a gold line sweeps under their headers. Pass a stable Set (the
  // rows are memoized on it).
  staleColumns?: ReadonlySet<string>
  flash?: CellFlash
}) {
  const { data, columns } = table.options
  const columnStats = React.useMemo(() => computeColumnStats(data, columns), [data, columns])

  // Layout signature passed to each (memoized) row so a column reorder or
  // visibility change forces the body to re-render in step with the header.
  const columnSig = table
    .getVisibleLeafColumns()
    .map((c) => c.id)
    .join(",")

  return (
    <Table
      aria-busy={staleColumns !== undefined && staleColumns.size > 0}
      // Below lg, a full-width table never gets narrower than its columns'
      // sizes, or a flex column would be squeezed to nothing on a phone.
      style={{ "--tbl-min-w": `${table.getTotalSize()}px` } as React.CSSProperties}
      className={cn("table-fixed", fullWidth ? "w-full max-lg:min-w-[var(--tbl-min-w)]" : "w-auto")}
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
                    <p className="mt-2 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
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
                        <span className="flex w-full">{headerEl}</span>
                      </HoverCardTrigger>
                      <HoverCardContent
                        side="top"
                        className="max-w-xs rounded-md border border-white/[0.08] bg-[var(--panel-raised)] p-0 text-left text-slate-300 shadow-xl"
                      >
                        {meta?.docHref ? (
                          <Link
                            href={meta.docHref}
                            className="group/doc block rounded-md p-4 transition-colors hover:bg-white/[0.03] focus-visible:bg-white/[0.03] focus-visible:outline-none"
                          >
                            {cardBody}
                            <p className="mt-2 flex items-center gap-1 text-xs font-medium text-slate-400 group-hover/doc:text-white">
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
                      <span className="stat-loading-bar absolute inset-y-0 w-2/5 rounded-full bg-[var(--ac-live)]" />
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
                columnStats={columnStats}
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
  )
}
