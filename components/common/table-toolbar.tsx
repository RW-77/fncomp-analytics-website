"use client"

import type { ReactNode } from "react"
import Image from "next/image"
import type { Table } from "@tanstack/react-table"

import { Input } from "@/components/ui/input"

// The row over a table: the site's name, then what acts on the rows
// (children), and at the right end what changes how the table looks.
export function TableToolbar({ children, end }: { children: ReactNode; end?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-white/[0.06] px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex shrink-0 items-center gap-0.5">
          <Image
            src="/fnanalytics_logo.png"
            alt=""
            width={38}
            height={38}
            className="size-7 shrink-0 -translate-y-[2px]"
          />
          <span className="font-[family-name:var(--font-sora)] text-[15px] font-bold text-white">
            FNAnalytics
          </span>
        </div>
        {children}
      </div>
      {end && <div className="flex items-center gap-2">{end}</div>}
    </div>
  )
}

// Filters a table's rows to those whose `columnId` contains what's typed.
export function TableSearch<TData>({
  table,
  columnId,
  placeholder,
}: {
  table: Table<TData>
  columnId: string
  placeholder: string
}) {
  const column = table.getColumn(columnId)
  return (
    <Input
      placeholder={placeholder}
      value={(column?.getFilterValue() as string) ?? ""}
      onChange={(event) => column?.setFilterValue(event.target.value)}
      className="h-9 w-full rounded-[4px] border-0 bg-[var(--panel-selected)] text-slate-100 shadow-none placeholder:text-slate-500 focus-visible:bg-[#303034] focus-visible:ring-0 sm:w-64 dark:bg-[var(--panel-selected)] dark:focus-visible:bg-[#303034]"
    />
  )
}
