import React from "react"

const Skeleton = ({ className, style }: { className?: string; style?: React.CSSProperties }) => (
  <div className={`animate-pulse rounded bg-white/[0.06] ${className ?? ""}`} style={style} />
)

const COLUMNS = [120, 80, 80, 80, 80, 80, 80]

/**
 * Loading skeleton in the shape of the players tab: filters, toolbar, table.
 * The <Suspense> fallback for every tab's content while it loads.
 */
export function TournamentTableSkeleton() {
  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2 py-2">
        <Skeleton className="h-ctl w-32" />
        <Skeleton className="h-ctl w-[190px] max-sm:w-0 max-sm:flex-1" />
        <Skeleton className="h-ctl w-[190px] max-sm:w-0 max-sm:flex-1" />
      </div>

      <div className="overflow-hidden rounded-panel bg-panel">
        <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
          <Skeleton className="h-ctl w-80" />
          <Skeleton className="h-ctl w-32 shrink-0" />
        </div>
        <div className="flex h-12 items-center gap-4 border-y border-line bg-raised px-3.5">
          {COLUMNS.map((w, i) => (
            <Skeleton key={i} className="h-3 shrink-0" style={{ width: w }} />
          ))}
        </div>
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            className="flex h-row items-center gap-4 border-b border-rule px-3.5 last:border-0"
          >
            {COLUMNS.map((w, j) => (
              <Skeleton key={j} className="h-3.5 shrink-0" style={{ width: w }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
