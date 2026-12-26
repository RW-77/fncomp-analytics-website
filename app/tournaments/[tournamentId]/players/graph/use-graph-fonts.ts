"use client"

import { useEffect, useState, type RefObject } from "react"

import type { Fonts } from "./theme"

// The site's own fonts, once every letter a graph could need has loaded: null
// until then. Graphs measure text to place it, which goes wrong with a
// stand-in font. Names use letters from several alphabets, each in its own
// font file, and passing them all to `load` fetches the right files. `root` is
// any element inside the tournament layout, which is where the fonts are set.
export function useGraphFonts(root: RefObject<HTMLElement | null>, names: string): Fonts | null {
  const [fonts, setFonts] = useState<Fonts | null>(null)
  useEffect(() => {
    let current = true
    const style = getComputedStyle(root.current ?? document.body)
    const family = (name: string) => style.getPropertyValue(name).trim() || "sans-serif"
    const loaded: Fonts = { text: family("--font-onest"), numbers: family("--font-plex-mono") }
    Promise.all(
      [400, 600, 700, 800].flatMap((weight) =>
        [loaded.text, loaded.numbers].map((f) =>
          document.fonts.load(`${weight} 14px ${f}`, `${names}0123456789×–.,%#`),
        ),
      ),
    )
      // A font that fails to load falls back; the graph is still readable.
      .catch(() => {})
      .then(() => current && setFonts(loaded))
    return () => {
      current = false
    }
  }, [root, names])
  return fonts
}
