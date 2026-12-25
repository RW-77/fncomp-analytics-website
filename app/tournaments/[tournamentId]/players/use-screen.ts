"use client"

import { useCallback, useEffect, useRef, useState } from "react"

// What the players tab shows: the table, the table with picking on, or the
// graph made from the picks.
export type Screen = "table" | "picking" | "graph"

const HISTORY_KEY = "playersScreen"

// Opening a graph adds an entry to the browser's history at the same URL, so
// the browser's Back button returns to picking, as the page's own does.
export function useScreen({
  canOpenGraph,
  onCancel,
}: {
  canOpenGraph: boolean // enough is picked for one
  onCancel: () => void
}) {
  const [screen, setScreen] = useState<Screen>("table")

  const startPicking = useCallback(() => setScreen("picking"), [])
  const openGraph = useCallback(() => {
    window.history.pushState({ [HISTORY_KEY]: "graph" }, "")
    setScreen("graph")
  }, [])
  const back = useCallback(() => {
    // The popstate this causes is what changes the screen. After coming back
    // from another tab by its link, though, the graph is still open but the
    // entry before this one is that tab.
    if (window.history.state?.[HISTORY_KEY] === "graph") window.history.back()
    else setScreen("picking")
  }, [])
  const cancel = useCallback(() => {
    onCancel()
    setScreen("table")
  }, [onCancel])

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const toGraph = event.state?.[HISTORY_KEY] === "graph"
      setScreen((screen) => {
        if (screen === "graph") return toGraph ? "graph" : "picking"
        // Forward again, unless what it needs has been unpicked meanwhile.
        return screen === "picking" && toGraph && canOpenGraph ? "graph" : screen
      })
    }
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [canOpenGraph])

  // Esc goes one step back. An open menu takes it first, and so does a field
  // being typed in.
  const latest = useRef({ screen, back, cancel })
  useEffect(() => {
    latest.current = { screen, back, cancel }
  })
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return
      if (event.target instanceof HTMLInputElement) {
        event.target.blur()
        return
      }
      const { screen, back, cancel } = latest.current
      if (screen === "graph") back()
      if (screen === "picking") cancel()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return { screen, startPicking, openGraph, back, cancel }
}
