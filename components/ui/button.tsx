import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// default: an action. primary: the one that matters most, in gold; also a
// choice that's on, beside `quiet` ones that aren't. ghost: no box until
// hovered.
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-[7px] rounded-ctl border border-transparent text-control font-semibold whitespace-nowrap outline-none transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-edge bg-raised text-ink hover:bg-lifted disabled:bg-transparent disabled:text-ink-2",
        primary:
          "border-gold bg-gold text-gold-ink hover:border-gold-strong hover:bg-gold-strong disabled:border-edge disabled:bg-transparent disabled:text-ink-2",
        quiet: "bg-panel text-ink-2 hover:bg-raised hover:text-ink disabled:text-ink-3",
        ghost: "text-ink-2 hover:bg-lifted hover:text-ink disabled:text-ink-3",
      },
      size: {
        default: "h-ctl px-3",
        sm: "h-ctl-sm px-3",
        xs: "h-[26px] px-[11px] text-[12.5px]",
        icon: "size-ctl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
