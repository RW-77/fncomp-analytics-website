"use client"

import { cn } from "@/lib/utils"

// A few choices side by side with one of them on, such as Heatmap | Off.
export function Segmented<T extends string | number | boolean>({
  label,
  options,
  value,
  onChange,
}: {
  label: string // names the group for screen readers
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex h-9 items-center gap-0.5 rounded-md bg-[var(--panel-raised)] p-[3px]"
    >
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-full rounded-[4px] px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-1 focus-visible:ring-white/30",
            value === option.value
              ? "bg-[var(--ac-tab-bg)] text-[var(--ac-tab-fg)]"
              : "text-slate-400 hover:text-white",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
