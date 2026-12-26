"use client"

import { useCallback, useEffect, useRef, useState } from "react"

// What the picks are for.
export type Purpose = "graph" | "compare"

// What the players tab shows: the table, the table with picking on, or what
// the picks made.
export type Screen = { step: "table" } | { step: "picking" | "open"; purpose: Purpose }

const TABLE: Screen = { step: "table" }
const HISTORY_KEY = "playersScreen"

// Opening a graph or a comparison adds an entry to the browser's history at the
// same URL, so the browser's Back button returns to picking, as the page's own
// does.
export function useScreen({
  canOpen,
  onCancel,
}: {
  canOpen: Record<Purpose, boolean> // enough is picked for it
  onCancel: () => void
}) {
  const [screen, setScreen] = useState<Screen>(TABLE)

  const startPicking = useCallback(
    (purpose: Purpose) => setScreen({ step: "picking", purpose }),
    [],
  )
  const open = useCallback((purpose: Purpose) => {
    const state = { [HISTORY_KEY]: purpose }
    // Forward can have led to an entry whose graph couldn't open any more. It's
    // used again, or Back would have to be pressed twice.
    if (window.history.state?.[HISTORY_KEY]) window.history.replaceState(state, "")
    else window.history.pushState(state, "")
    setScreen({ step: "open", purpose })
  }, [])
  const cancel = useCallback(() => {
    onCancel()
    setScreen(TABLE)
  }, [onCancel])

  const back = useCallback(() => {
    // The popstate this causes is what changes the screen. After coming back
    // from another tab by its link, though, the graph is still open but the
    // entry before this one is that tab.
    if (window.history.state?.[HISTORY_KEY]) window.history.back()
    else setScreen((screen) => (screen.step === "open" ? { ...screen, step: "picking" } : screen))
  }, [])

  // Read by the listeners below, which are added once.
  const latest = useRef({ screen, canOpen, back, cancel })
  useEffect(() => {
    latest.current = { screen, canOpen, back, cancel }
  })

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const { screen, canOpen } = latest.current
      if (screen.step === "table") return
      const { purpose } = screen
      // Forward again, unless what it needs has been unpicked meanwhile, or the
      // entry is for the other purpose.
      const isOpen =
        event.state?.[HISTORY_KEY] === purpose && (screen.step === "open" || canOpen[purpose])
      setScreen({ step: isOpen ? "open" : "picking", purpose })
    }
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [])

  // Esc goes one step back. An open menu takes it first, and so does a field
  // being typed in.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return
      if (event.target instanceof HTMLInputElement) {
        event.target.blur()
        return
      }
      const { screen, back, cancel } = latest.current
      if (screen.step === "open") back()
      if (screen.step === "picking") cancel()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return { screen, startPicking, open, back, cancel }
}
