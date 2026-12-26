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
import type { TablePicking } from "@/components/common/use-data-table"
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
  columnValues?: ColumnValues
  picking?: TablePicking
}

// Cells whose value changed in the latest data, as `${rowId}:${columnId}`.
// `version` goes up with each new set, so a cell that changes again replays
// its flash.
export type CellFlash = { version: number; cells: ReadonlySet<string> }

// For the heatmap: the values of each column whose meta.higherIsBetter is set,
// ascending. Its cells carry data-hl and their percentile (0–1) as --pct; the
// tint itself is CSS (globals.css), shown only while the page turns it on.
type ColumnValues = ReadonlyMap<string, number[]>

function heatmapValues<TData>(data: TData[], columns: ColumnDef<TData, unknown>[]): ColumnValues {
  const values = new Map<string, number[]>()
  for (const column of columns) {
    if (!column.meta?.higherIsBetter || !("accessorKey" in column)) continue
    const key = String(column.accessorKey)
    const ascending = data
      .map((row) => (row as Record<string, unknown>)[key])
      .filter((v): v is number => typeof v === "number" && !Number.isNaN(v))
      .sort((a, b) => a - b)
    // Fewer players than this and a percentile doesn't mean much.
    if (ascending.length >= 10) values.set(key, ascending)
  }
  return values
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

function heatAttrs(ascending: number[] | undefined, value: unknown) {
  if (!ascending || typeof value !== "number") return undefined
  return {
    "data-hl": "",
    style: { "--pct": percentile(ascending, value).toFixed(3) } as React.CSSProperties,
  }
}

function DataTableRowImpl<TData>({
  row,
  isSelected,
  onRowClick,
  staleColumns,
  flash,
  columnValues,
  picking,
}: DataTableRowProps<TData>) {
  const pickedColor = picking?.rows.get(row.id)
  const canPick = picking && (pickedColor !== undefined || picking.rows.size < picking.maxRows)
  let onClick = onRowClick && (() => onRowClick(row.original))
  if (picking) onClick = canPick ? () => picking.toggleRow(row.id) : undefined
  return (
    <TableRow
      data-state={row.getIsSelected() && "selected"}
      onClick={onClick}
      className={cn(
        "border-rule hover:bg-white/3",
        onClick && "cursor-pointer",
        picking && !canPick && "cursor-not-allowed",
        pickedColor && "bg-white/7 hover:bg-white/9",
        isSelected && "bg-gold/10 hover:bg-gold/14",
      )}
    >
      {row.getVisibleCells().map((cell, i) => {
        const flashed = flash?.cells.has(`${row.id}:${cell.column.id}`)
        const heat = heatAttrs(columnValues?.get(cell.column.id), cell.getValue())
        // A picked row has its color down its left edge.
        const edge = i === 0 && pickedColor ? `inset 3px 0 ${pickedColor}` : undefined
        return (
          <TableCell
            {...heat}
            style={{ ...heat?.style, boxShadow: edge }}
            // A new key remounts the cell, which restarts its flash.
            key={flashed ? `${cell.id}@${flash!.version}` : cell.id}
            className={cn(
              "h-row truncate px-2 py-0 font-num text-table font-medium tabular-nums transition-opacity duration-200 first:pl-3.5",
              staleColumns?.has(cell.column.id) && "opacity-45",
              flashed && "stat-flash",
              picking?.columns?.picked.includes(cell.column.id) &&
                "shadow-[inset_1px_0_var(--accent-gold),inset_-1px_0_var(--accent-gold)]",
            )}
          >
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </TableCell>
        )
      })}
    </TableRow>
  )
}

// A header with a card about its column over it while it's pointed at. Clicking
// the header closes the card, which would otherwise stay in the way of the
// toolbar, until the pointer comes back to it. Not until it leaves: Radix can
// still open the card just after that (it runs one timer from the pointer and
// one from the focus a click gives, and leaving stops only the last).
function HeaderCard({ header, children }: { header: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  const clicked = React.useRef(false)
  return (
    <HoverCard open={open} onOpenChange={(open) => setOpen(open && !clicked.current)}>
      <HoverCardTrigger asChild>
        <span
          className="flex w-full"
          onClick={() => {
            clicked.current = true
            setOpen(false)
          }}
          onPointerEnter={() => (clicked.current = false)}
        >
          {header}
        </span>
      </HoverCardTrigger>
      <HoverCardContent
        side="top"
        className="max-w-xs rounded-ctl border border-edge bg-raised p-0 text-left text-ink-2 shadow-none"
      >
        {children}
      </HoverCardContent>
    </HoverCard>
  )
}

// Whether a row looks the same before and after a pick.
function samePicking(id: string, a: TablePicking | undefined, b: TablePicking | undefined) {
  if (a === b) return true
  if (!a || !b) return false
  return (
    a.rows.get(id) === b.rows.get(id) &&
    a.rows.size >= a.maxRows === b.rows.size >= b.maxRows &&
    a.columns?.picked.join() === b.columns?.picked.join()
  )
}

// Explicit comparator spells out the full set of inputs a row's render depends
// on: its data (`row`, a stable reference — see `columnSig`), selection state,
// column layout, click handler, and what's picked. A selection change then re-renders only the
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
    prev.columnValues === next.columnValues &&
    samePicking(prev.row.id, prev.picking, next.picking),
) as typeof DataTableRowImpl

// The table itself: headers over rows that scroll inside their own box. Its
// sort, search and columns come from the page's useDataTable, and the page
// draws the panel around it and anything above it (see TableToolbar).
export function DataTable<TData>({
  table,
  fitsFromLg = false,
  fillHeight = false,
  selectedRowId,
  onRowClick,
  staleColumns,
  flash,
}: {
  table: TableState<TData>
  // From the lg breakpoint up, never scroll sideways: a column with meta.flex
  // gives up the space instead.
  fitsFromLg?: boolean
  // Fill the parent's height and let the row area scroll within it, instead of
  // the default self-sizing box capped a little under the window's height.
  // Used where the table shares a fixed-height row with a sibling (see the
  // leaderboard).
  fillHeight?: boolean
  selectedRowId?: string
  onRowClick?: (row: TData) => void
  // Column ids whose values are out of date while new data loads: their cells
  // dim and a gold line sweeps under their headers. Pass a stable Set (the
  // rows are memoized on it).
  staleColumns?: ReadonlySet<string>
  flash?: CellFlash
}) {
  const { data, columns, meta: tableMeta } = table.options
  const picking = tableMeta?.picking
  const columnValues = React.useMemo(() => heatmapValues(data, columns), [data, columns])

  // Layout signature passed to each (memoized) row so a column reorder or
  // visibility change forces the body to re-render in step with the header.
  const columnSig = table
    .getVisibleLeafColumns()
    .map((c) => c.id)
    .join(",")

  return (
    <Table
      aria-busy={staleColumns !== undefined && staleColumns.size > 0}
      // Columns share the panel's width by their sizes, and scroll sideways
      // rather than get narrower than them.
      style={{ "--min-w": `${table.getTotalSize()}px` } as React.CSSProperties}
      className={cn("table-fixed", fitsFromLg ? "max-lg:min-w-(--min-w)" : "min-w-(--min-w)")}
      containerClassName={cn(
        "max-h-[calc(100dvh-120px)] min-h-80 overflow-y-auto",
        fillHeight && "lg:max-h-none lg:min-h-0 lg:flex-1",
      )}
    >
      <TableHeader>
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id} className="border-0 hover:bg-transparent">
            {headerGroup.headers.map((header) => {
              const meta = header.column.columnDef.meta
              const headerEl = header.isPlaceholder
                ? null
                : flexRender(header.column.columnDef.header, header.getContext())
              // The card opens over whatever is above the table, which while
              // picking is what the picks lead to.
              const description = header.isPlaceholder || picking ? undefined : meta?.description

              // Shared card body (title + description + optional advanced note),
              // reused whether or not the card links out to docs.
              const cardBody = description ? (
                <>
                  <p className="text-sm font-semibold text-ink">{meta?.label}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink [text-wrap:wrap]">
                    {description}
                  </p>
                  {meta?.advanced ? <p className="mt-2 text-caption">Advanced metric</p> : null}
                </>
              ) : null

              return (
                <TableHead
                  key={header.id}
                  style={meta?.flex ? undefined : { width: header.getSize() }}
                  className="sticky top-0 z-10 h-auto border-y border-line bg-raised px-0 first:pl-3.5"
                >
                  {description ? (
                    <HeaderCard header={headerEl}>
                      {meta?.docHref ? (
                        <Link
                          href={meta.docHref}
                          className="group/doc block p-3.5 transition-colors hover:bg-white/3 focus-visible:outline-2 focus-visible:outline-white"
                        >
                          {cardBody}
                          <p className="mt-2 flex items-center gap-1 text-caption font-medium group-hover/doc:text-ink">
                            View documentation
                            <ArrowUpRight className="size-3.5" />
                          </p>
                        </Link>
                      ) : (
                        <div className="p-3.5">
                          {cardBody}
                          <p className="mt-2 text-caption">Click to sort</p>
                        </div>
                      )}
                    </HeaderCard>
                  ) : (
                    headerEl
                  )}
                  {staleColumns?.has(header.column.id) && (
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-x-2 bottom-0 h-0.5 overflow-hidden"
                    >
                      <span className="stat-loading-bar absolute inset-y-0 w-2/5 rounded-full bg-gold" />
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
                columnValues={columnValues}
                picking={picking}
              />
            ))
        ) : (
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={columns.length} className="h-[90px] text-center text-sm text-ink-2">
              No results.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  )
}
