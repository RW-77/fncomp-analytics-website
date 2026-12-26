"use client"

import { useCallback, useMemo, useState } from "react"

import { PLAYER_COLORS } from "./player-colors"

export const MAX_STATS = 2
export const MAX_PLAYERS = 15 // on a graph
export const MIN_COMPARED = 2
export const MAX_COMPARED = 5

// `slot` is the player's color in PLAYER_COLORS. They keep it while others
// come and go.
export type PickedPlayer = { id: string; slot: number }

export const colorOf = (player: PickedPlayer) => PLAYER_COLORS[player.slot]

// The stats and players picked for a graph, or the players picked to compare.
// The first stat of two is x.
export function usePicks() {
  const [stats, setStats] = useState<string[]>([])
  const [players, setPlayers] = useState<PickedPlayer[]>([])

  const toggleStat = useCallback((key: string) => {
    setStats((stats) => {
      if (stats.includes(key)) return stats.filter((k) => k !== key)
      return stats.length < MAX_STATS ? [...stats, key] : stats
    })
  }, [])

  const togglePlayer = useCallback((id: string) => {
    setPlayers((players) => {
      if (players.some((p) => p.id === id)) return players.filter((p) => p.id !== id)
      if (players.length >= MAX_PLAYERS) return players
      const slot = PLAYER_COLORS.findIndex((_, i) => !players.some((p) => p.slot === i))
      return [...players, { id, slot }]
    })
  }, [])

  const clear = useCallback(() => {
    setStats([])
    setPlayers([])
  }, [])

  return useMemo(
    () => ({ stats, players, setStats, toggleStat, togglePlayer, clear }),
    [stats, players, toggleStat, togglePlayer, clear],
  )
}

export type Picks = ReturnType<typeof usePicks>
