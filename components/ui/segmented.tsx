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
      className="inline-flex h-ctl shrink-0 divide-x divide-edge overflow-hidden rounded-ctl border border-edge bg-raised"
    >
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-full cursor-pointer px-[10px] text-control whitespace-nowrap outline-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white",
            value === option.value
              ? "bg-gold-tint font-semibold text-gold-text"
              : "font-medium text-ink-2 hover:bg-lifted hover:text-ink",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
