"use client"

import type { ReactNode } from "react"
import Image from "next/image"
import type { Table } from "@tanstack/react-table"

import { Input } from "@/components/ui/input"

// The row over a table: the site's name, then what acts on the rows
// (children), and at the right end what changes how the table looks.
export function TableToolbar({ children, end }: { children: ReactNode; end?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-[7px] px-3.5 py-2.5">
      <div className="mr-1.5 flex shrink-0 items-center gap-0.5">
        <Image
          src="/fnanalytics_logo.png"
          alt=""
          width={38}
          height={38}
          className="size-6 shrink-0 -translate-y-px"
        />
        <span className="font-[family-name:var(--font-sora)] text-sm font-bold text-ink">
          FNAnalytics
        </span>
      </div>
      {children}
      {end && <div className="ml-auto flex items-center gap-2">{end}</div>}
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
      type="search"
      aria-label={placeholder}
      className="w-[210px] max-sm:w-0 max-sm:min-w-[150px] max-sm:flex-1"
    />
  )
}
