"use client"

import * as SliderPrimitive from "@radix-ui/react-slider"

const thumb =
  "block h-ctl w-1.5 cursor-ew-resize rounded-[2px] bg-gold outline-none transition-colors hover:bg-gold-strong focus-visible:bg-white"

// A two-handled range slider under its name and value: the players tab's
// distance and time filters, and the homepage's stats demo. The selected range
// is a tall gold block, so it reads as a filter and is easy to grab.
export function SliderRange({
  label,
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  unit = "",
}: {
  label: string
  value: [number, number]
  onValueChange: (value: [number, number]) => void
  min?: number
  max?: number
  step?: number
  unit?: string
}) {
  return (
    <div>
      <div className="mb-[3px] flex items-baseline justify-between gap-3 text-caption leading-[14px] whitespace-nowrap text-ink-2">
        <span className="font-semibold">{label}</span>
        <span className="font-num font-medium tabular-nums">
          {value[0]}–{value[1]}
          {unit ? ` ${unit}` : ""}
        </span>
      </div>
      {/* The side borders keep a handle at either end inside the box. */}
      <SliderPrimitive.Root
        value={value}
        onValueChange={(newValue) => onValueChange(newValue as [number, number])}
        min={min}
        max={max}
        step={step}
        className="relative flex h-ctl w-full cursor-pointer touch-none items-center rounded-[3px] border-x-[6px] border-transparent bg-panel select-none"
      >
        <SliderPrimitive.Track className="relative h-full w-full grow">
          <SliderPrimitive.Range className="absolute h-full border-y border-gold bg-gold/25" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb aria-label={`${label} minimum`} className={thumb} />
        <SliderPrimitive.Thumb aria-label={`${label} maximum`} className={thumb} />
      </SliderPrimitive.Root>
    </div>
  )
}
