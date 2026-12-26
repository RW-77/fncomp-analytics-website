"use client"

import { cn } from "@/lib/utils"

// A few choices side by side with one of them on, such as Heatmap | Off.
export function Segmented<T extends string | number | boolean>({
  label,
  showLabel = false,
  size = "default",
  options,
  value,
  onChange,
}: {
  label: string // names the group for screen readers
  showLabel?: boolean // and shows its name beside it
  size?: "default" | "sm"
  // One with a reason can't be chosen. Say the reason nearby too: a touch
  // screen has no tooltip.
  options: { value: T; label: string; disabledReason?: string }[]
  value: T
  onChange: (value: T) => void
}) {
  const group = (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "inline-flex shrink-0 divide-x divide-edge overflow-hidden rounded-ctl border border-edge bg-raised",
        size === "sm" ? "h-ctl-sm" : "h-ctl",
      )}
    >
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          disabled={option.disabledReason !== undefined}
          title={option.disabledReason}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-full cursor-pointer px-[10px] text-control whitespace-nowrap outline-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:text-ink-3 disabled:hover:bg-transparent",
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
  if (!showLabel) return group
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden className="text-control whitespace-nowrap text-ink-2">
        {label}
      </span>
      {group}
    </div>
  )
}
