"use client"

import { cn } from "@/lib/utils"

// Turns one thing on or off, such as a graph's trend line.
export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex h-ctl-sm cursor-pointer items-center gap-[7px] rounded-[2px] text-control font-medium whitespace-nowrap text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <span
        aria-hidden
        className={cn(
          "grid size-3.5 place-items-center rounded-[2px] border",
          checked ? "border-gold" : "border-ink-3",
        )}
      >
        {checked && <span className="size-2 bg-gold" />}
      </span>
      {label}
    </button>
  )
}
