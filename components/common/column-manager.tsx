"use client"

import * as React from "react"
import type { Column, Table } from "@tanstack/react-table"
import {
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers"
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { GripVertical, Lock, Search, SlidersHorizontal } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

function labelOf<TData>(column: Column<TData, unknown>): string {
  return column.columnDef.meta?.label ?? column.id
}

export function ColumnManager<TData>({ table }: { table: Table<TData> }) {
  const [mode, setMode] = React.useState<"toggle" | "reorder">("toggle")
  const [query, setQuery] = React.useState("")

  const visibleCount = table.getVisibleLeafColumns().length
  const totalCount = table.getAllLeafColumns().length

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button>
          <SlidersHorizontal />
          Columns
        </Button>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 border-l border-line bg-panel p-0 text-ink shadow-none sm:max-w-[420px]"
      >
        <SheetHeader className="gap-1 px-5 pt-5 pb-3">
          <SheetTitle className="font-title text-lg font-bold text-ink">Columns</SheetTitle>
          <SheetDescription className="text-control text-ink-2 tabular-nums">
            {visibleCount} of {totalCount} shown
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-3 border-b border-line px-5 pb-4">
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => table.toggleAllColumnsVisible(true)}>
              Show all
            </Button>
            <Button size="sm" onClick={() => table.toggleAllColumnsVisible(false)}>
              Hide all
            </Button>
            <Button
              size="sm"
              variant={mode === "reorder" ? "primary" : "default"}
              aria-pressed={mode === "reorder"}
              onClick={() => setMode((m) => (m === "reorder" ? "toggle" : "reorder"))}
              className="ml-auto"
            >
              Reorder
            </Button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-2" />
            <Input
              placeholder="Search columns…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {mode === "toggle" ? (
            <ToggleList table={table} query={query.trim().toLowerCase()} />
          ) : (
            <ReorderList table={table} query={query.trim().toLowerCase()} />
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

// ---------------------------------------------------------------------------
// Toggle mode — grouped checkboxes (visibility)
// ---------------------------------------------------------------------------

function ToggleList<TData>({ table, query }: { table: Table<TData>; query: string }) {
  const matches = (label: string) => label.toLowerCase().includes(query)

  const pinned = table.getAllColumns().filter((c) => !c.getCanHide() && matches(labelOf(c)))

  // Group hideable columns by meta.group, preserving first-appearance order.
  const groups: { name: string; columns: Column<TData, unknown>[] }[] = []
  const index = new Map<string, number>()
  for (const column of table.getAllColumns()) {
    if (!column.getCanHide() || !matches(labelOf(column))) continue
    const name = column.columnDef.meta?.group ?? "Other"
    if (!index.has(name)) {
      index.set(name, groups.length)
      groups.push({ name, columns: [] })
    }
    groups[index.get(name)!].columns.push(column)
  }

  if (pinned.length === 0 && groups.length === 0) {
    return <p className="px-2 text-sm text-ink-2">No matching columns.</p>
  }

  return (
    <div className="space-y-5">
      {pinned.length > 0 && (
        <div className="space-y-0.5">
          {pinned.map((column) => {
            const Icon = column.columnDef.meta?.icon
            return (
              <div
                key={column.id}
                className="flex items-center gap-3 rounded-ctl px-2 py-1.5 text-ink-2"
              >
                <Lock className="size-3.5 shrink-0 text-ink-3" />
                {Icon ? <Icon className="size-4 shrink-0 text-ink-2" /> : null}
                <span className="text-sm">{labelOf(column)}</span>
                <span className="ml-auto text-caption text-ink-3">pinned</span>
              </div>
            )
          })}
        </div>
      )}

      {groups.map((group) => (
        <div key={group.name} className="space-y-0.5">
          <div className="px-2 pb-1 text-caption font-semibold text-ink-2">{group.name}</div>
          {group.columns.map((column) => (
            <ColumnToggleRow key={column.id} column={column} />
          ))}
        </div>
      ))}
    </div>
  )
}

function ColumnToggleRow<TData>({ column }: { column: Column<TData, unknown> }) {
  const Icon = column.columnDef.meta?.icon
  const id = `col-toggle-${column.id}`

  return (
    <div className="flex items-center gap-3 rounded-ctl px-2 py-1.5 hover:bg-raised">
      <Checkbox
        id={id}
        checked={column.getIsVisible()}
        onCheckedChange={(v) => column.toggleVisibility(!!v)}
        className="rounded-[3px] border-ink-3 shadow-none focus-visible:border-white focus-visible:ring-white/50 data-[state=checked]:border-gold data-[state=checked]:bg-gold data-[state=checked]:text-gold-ink dark:data-[state=checked]:bg-gold"
      />
      {Icon ? <Icon className="size-4 shrink-0 text-ink-2" /> : null}
      <label htmlFor={id} className="flex-1 cursor-pointer text-sm text-ink select-none">
        {labelOf(column)}
      </label>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Reorder mode — flat drag-and-drop list of visible columns
// ---------------------------------------------------------------------------

function ReorderList<TData>({ table, query }: { table: Table<TData>; query: string }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const order = table.getState().columnOrder.length
    ? table.getState().columnOrder
    : table.getAllLeafColumns().map((c) => c.id)

  const reorderable = table.getVisibleLeafColumns().filter((c) => c.getCanHide())
  const shown = query
    ? reorderable.filter((c) => labelOf(c).toLowerCase().includes(query))
    : reorderable
  const items = shown.map((c) => c.id)

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const from = order.indexOf(String(active.id))
    const to = order.indexOf(String(over.id))
    if (from === -1 || to === -1) return
    table.setColumnOrder(arrayMove(order, from, to))
  }

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-ink">
          Reorder columns{query ? "" : ` (${reorderable.length})`}
        </h3>
        <p className="mt-0.5 text-xs text-ink-2">Drag the handle to change column order.</p>
      </div>

      {shown.length === 0 ? (
        <p className="px-2 text-sm text-ink-2">No matching columns.</p>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis, restrictToParentElement]}
          onDragEnd={onDragEnd}
        >
          <SortableContext items={items} strategy={verticalListSortingStrategy}>
            <div className="space-y-1">
              {shown.map((column) => (
                <SortableRow
                  key={column.id}
                  id={column.id}
                  label={labelOf(column)}
                  Icon={column.columnDef.meta?.icon}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  )
}

function SortableRow({
  id,
  label,
  Icon,
}: {
  id: string
  label: string
  Icon?: React.ComponentType<{ className?: string }>
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex items-center gap-2.5 rounded-ctl bg-raised px-3 py-2",
        isDragging && "relative z-10 ring-1 ring-gold",
      )}
    >
      <button
        type="button"
        aria-label={`Drag ${label}`}
        className="cursor-grab touch-none text-ink-2 transition-colors hover:text-ink focus-visible:text-gold focus-visible:outline-none active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>
      {Icon ? <Icon className="size-4 shrink-0 text-ink-2" /> : null}
      <span className="text-sm text-ink">{label}</span>
    </div>
  )
}
