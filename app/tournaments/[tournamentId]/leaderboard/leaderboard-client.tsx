"use client"

import { useCallback, useMemo, useState, useTransition } from "react"

import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/common/data-table"
import { TableSearch, TableToolbar } from "@/components/common/table-toolbar"
import { useDataTable } from "@/components/common/use-data-table"
import type { LeaderboardData } from "@/lib/types"
import { cn } from "@/lib/utils"

import { leaderboardColumns, type LeaderboardRow } from "./columns"
import { TeamDetailPanel, type TeamDetail } from "./team-detail-panel"
import type { StandingGame } from "./standings-chart"

// "cumulative" = all matches; a number = standings after that match (1-based).
type Selection = "cumulative" | number

const getRowId = (row: LeaderboardRow) => row.teamId

function snapshot(data: LeaderboardData, upTo: number): LeaderboardRow[] {
  const totals = data.teams
    .map((team) => {
      let points = 0
      let wins = 0
      let kills = 0
      let matches = 0
      for (let i = 0; i < upTo; i++) {
        const m = team.perMatch[i]
        if (!m) continue
        points += m.points
        wins += m.win
        kills += m.kills
        matches += 1
      }
      return {
        teamId: team.teamId,
        team: team.name,
        players: team.players,
        points,
        wins,
        kills,
        matches,
      }
    })
    .filter((row) => row.matches > 0)

  // Ties on points break on victory royales first, then total eliminations
  // (verified against the official leaderboard order), not the per-match
  // placement tiebreaker.
  totals.sort((a, b) => b.points - a.points || b.wins - a.wins || b.kills - a.kills)

  return totals.map((row, i) => ({
    teamId: row.teamId,
    rank: i + 1,
    team: row.team,
    players: row.players,
    points: row.points,
    matches: row.matches,
    wins: row.wins,
    kills: row.kills,
  }))
}

export function LeaderboardClient({ data }: { data: LeaderboardData }) {
  const [selected, setSelected] = useState<Selection>("cumulative")
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const upTo = selected === "cumulative" ? data.matchCount : selected
  const rows = useMemo(() => snapshot(data, upTo), [data, upTo])
  const table = useDataTable({
    data: rows,
    columns: leaderboardColumns,
    getRowId,
    initialSorting: [{ id: "points", desc: true }],
  })

  // Default to the current rank-1 team until the user clicks a row.
  const activeTeamId = selectedTeamId ?? rows[0]?.teamId ?? null

  const activeTeam = useMemo<TeamDetail | null>(() => {
    if (!activeTeamId) return null
    const source = data.teams.find((t) => t.teamId === activeTeamId)
    const row = rows.find((r) => r.teamId === activeTeamId)
    if (!source || !row) return null

    // Full standing progression — the team's rank after each game across the
    // whole tournament, independent of the match scrubber. `snapshot(k)` is the
    // same ranking the table uses, so standings stay consistent.
    const games: StandingGame[] = Array.from({ length: data.matchCount }, (_, i) => {
      const m = source.perMatch[i]
      const ranked = snapshot(data, i + 1)
      const idx = ranked.findIndex((r) => r.teamId === activeTeamId)
      return {
        game: i + 1,
        standing: idx === -1 ? null : idx + 1,
        placement: m?.placement ?? null,
        points: m?.points ?? null,
        kills: m?.kills ?? null,
        win: m?.win === 1,
        played: m != null,
        matchId: m?.matchId ?? null,
      }
    })

    // Placement tallies over the games counted in the current view. Top 5s
    // and top 10s include wins.
    let placementSum = 0
    let placementCount = 0
    let top5 = 0
    let top10 = 0
    for (let i = 0; i < upTo; i++) {
      const p = source.perMatch[i]?.placement
      if (p != null) {
        placementSum += p
        placementCount += 1
        if (p <= 5) top5 += 1
        if (p <= 10) top10 += 1
      }
    }

    return {
      teamId: activeTeamId,
      name: source.name,
      players: source.players,
      rank: row.rank,
      matches: row.matches,
      points: row.points,
      wins: row.wins,
      kills: row.kills,
      avgKills: row.matches ? row.kills / row.matches : null,
      top5,
      top10,
      avgPlacement: placementCount ? placementSum / placementCount : null,
      games,
    }
  }, [data, activeTeamId, rows, upTo])

  // A stable identity, so the memoized DataTable rows aren't invalidated on
  // every render (setState functions are already stable).
  const handleRowClick = useCallback((row: LeaderboardRow) => setSelectedTeamId(row.teamId), [])

  // Switching matches recomputes the whole table; run it as a non-urgent
  // transition so the click stays responsive.
  const selectMatch = useCallback((next: Selection) => startTransition(() => setSelected(next)), [])

  return (
    // Filters span the top row; the table and panel share the second row (split
    // about 55/45), whose
    // track is capped at 68vh (`minmax(0,68vh)`) so both panes get the same
    // bounded height and each scrolls internally instead of the taller one
    // forcing dead space into the other. Tune the shared height by editing that
    // 68vh value below (it's the only height knob for both panes).
    <div className="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,68vh)]">
      {data.matchCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 lg:col-span-2">
          <MatchButton active={selected === "cumulative"} onClick={() => selectMatch("cumulative")}>
            Cumulative
          </MatchButton>
          {Array.from({ length: data.matchCount }, (_, i) => i + 1).map((n) => (
            <MatchButton key={n} active={selected === n} onClick={() => selectMatch(n)}>
              {n}
            </MatchButton>
          ))}
        </div>
      )}

      {/* .leaderboard-table carries the shared table type and row-height
          tokens (globals.css). */}
      <div className="leaderboard-table overflow-hidden rounded-md bg-[var(--panel)] lg:flex lg:h-full lg:min-h-0 lg:flex-col">
        <TableToolbar>
          <TableSearch table={table} columnId="team" placeholder="Search for a team" />
        </TableToolbar>
        <DataTable
          table={table}
          fullWidth
          fillHeight
          selectedRowId={activeTeamId ?? undefined}
          onRowClick={handleRowClick}
        />
      </div>

      <TeamDetailPanel team={activeTeam} />
    </div>
  )
}

function MatchButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Button
      asChild={false}
      variant={active ? "default" : "outline"}
      onClick={onClick}
      className={cn(
        "h-9 rounded-md px-4 text-xs shadow-none",
        active
          ? "border-0 bg-[var(--accent-gold)] font-semibold text-[var(--accent-gold-fg)] hover:bg-[var(--accent-gold-strong)] dark:bg-[var(--accent-gold)] dark:hover:bg-[var(--accent-gold-strong)]"
          : "border-white/[0.08] bg-transparent font-medium text-slate-400 hover:bg-white/[0.06] hover:text-slate-200",
      )}
    >
      {children}
    </Button>
  )
}
