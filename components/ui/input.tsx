import * as React from "react"

import { cn } from "@/lib/utils"

// 16px text on phones: iOS zooms the page in on anything smaller.
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-ctl w-full min-w-0 rounded-ctl border border-edge bg-raised px-[9px] text-base text-ink outline-none placeholder:text-ink-2 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white disabled:cursor-not-allowed disabled:text-ink-2 md:text-control",
        className,
      )}
      {...props}
    />
  )
}

export { Input }
