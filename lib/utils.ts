import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// The design tokens in app/globals.css that aren't Tailwind's own names, so
// that a later class still replaces an earlier one of the same kind.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      spacing: ["ctl", "ctl-sm", "row"],
      radius: ["ctl", "panel"],
      text: ["table", "control", "caption"],
      font: ["title", "head", "num"],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
