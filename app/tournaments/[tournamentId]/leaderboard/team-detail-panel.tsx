import { Flag } from "@/components/common/flag"
import type { TeamPlayer } from "@/lib/types"
import { cn } from "@/lib/utils"

import { StandingsChart, type StandingGame } from "./standings-chart"

// Everything the panel renders for the selected team. Header aggregates
// (rank/points/wins/kills/top 5s/top 10s/averages) reflect the current
// match-scrubber view; `games` is the full standing progression for the chart
// and cards.
export type TeamDetail = {
  teamId: string
  name: string
  // Per-teammate identities (name + flag) for the header.
  players: TeamPlayer[]
  rank: number
  matches: number
  points: number
  wins: number
  kills: number
  avgKills: number | null
  // Placements of 5th/10th or better, wins included.
  top5: number
  top10: number
  avgPlacement: number | null
  games: StandingGame[]
}

function ordinalSuffix(n: number): string {
  const s = ["th", "st", "nd", "rd"]
  const v = n % 100
  return s[(v - 20) % 10] || s[v] || s[0]
}

const ordinal = (n: number) => `${n}${ordinalSuffix(n)}`

export function TeamDetailPanel({ team }: { team: TeamDetail | null }) {
  if (!team) {
    return (
      <aside className="rounded-md bg-[var(--panel)] p-4">
        <div className="text-sm text-slate-500">Select a team to see details.</div>
      </aside>
    )
  }

  // Counts the cards below (the whole tournament), not the scrubber's view.
  const playedCount = team.games.filter((g) => g.played).length

  const stats: { label: string; value: string }[] = [
    { label: "Wins", value: String(team.wins) },
    { label: "Top 5s", value: String(team.top5) },
    { label: "Top 10s", value: String(team.top10) },
    { label: "Elims", value: String(team.kills) },
    { label: "Avg elims", value: team.avgKills != null ? team.avgKills.toFixed(1) : "—" },
    {
      label: "Avg place",
      value: team.avgPlacement != null ? team.avgPlacement.toFixed(1) : "—",
    },
  ]

  return (
    <aside className="rounded-md bg-[var(--panel)] p-5 lg:h-full lg:min-h-0 lg:overflow-y-auto">
      <Header team={team} />
      <Stats stats={stats} />

      <SectionLabel className="mt-6">Tournament standings history</SectionLabel>
      <div className="mt-1">
        <StandingsChart games={team.games} />
      </div>

      <SectionLabel className="mt-5">
        {playedCount} {playedCount === 1 ? "match" : "matches"}
      </SectionLabel>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {team.games.map((g) => (
          <GameCard key={g.game} game={g} />
        ))}
      </div>
    </aside>
  )
}

// The place, points and stats use the table's number face (IBM Plex Mono).
const bigNum =
  "[font-family:var(--font-plex-mono)] text-[34px] leading-none font-semibold tracking-tight text-white"
const statNum = "[font-family:var(--font-plex-mono)] font-semibold tabular-nums text-white"

// The place in its own column, then the players one per line (a long name
// wraps within its own line), then the points at the top right.
function Header({ team }: { team: TeamDetail }) {
  return (
    <div className="flex items-start gap-4">
      <div className={cn(bigNum, "min-w-[2.6ch] shrink-0")}>{ordinal(team.rank)}</div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 pt-0.5 text-[17px] leading-snug font-semibold text-white">
        {team.players.length > 0 ? (
          team.players.map((p) => (
            <div key={p.epicId} className="break-words">
              <Flag token={p.flag} className="mr-1.5 align-[0.00em]" />
              {p.name}
            </div>
          ))
        ) : (
          <div className="break-words">{team.name}</div>
        )}
      </div>
      <div className="shrink-0 text-right">
        <div className={bigNum}>{team.points.toLocaleString()}</div>
        <div className="mt-1.5 text-[13px] text-slate-400">points</div>
      </div>
    </div>
  )
}

// One row between hairlines, numbers over labels.
function Stats({ stats }: { stats: { label: string; value: string }[] }) {
  return (
    <dl className="mt-5 grid grid-cols-6 gap-x-2 border-y border-white/[0.06] py-3">
      {stats.map((s) => (
        <div key={s.label} className="flex min-w-0 flex-col-reverse">
          <dt className="mt-1 truncate text-[12px] text-slate-500">{s.label}</dt>
          <dd className={cn(statNum, "text-[19px] leading-none")}>{s.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "font-[family-name:var(--font-lato)] text-[13.5px] font-bold text-slate-300",
        className,
      )}
    >
      {children}
    </div>
  )
}

function GameCard({ game }: { game: StandingGame }) {
  const className =
    "flex items-center justify-between gap-2 rounded-[5px] bg-[var(--panel-raised)] px-3 py-2.5"
  const content = (
    <>
      <div>
        <div className="font-[family-name:var(--font-lato)] text-[13px] font-bold text-slate-200">
          Game {game.game}
        </div>
        <div className="mt-0.5 text-xs text-slate-400">
          {game.played ? `${game.points} pts · ${game.kills} elims` : "Did not play"}
        </div>
      </div>
      <div
        className={cn(
          "text-lg font-semibold tabular-nums",
          game.win ? "text-[var(--accent-gold)]" : "text-white",
        )}
      >
        {game.placement != null ? ordinal(game.placement) : "—"}
      </div>
    </>
  )

  // Games with a processed replay open their match page in a new tab.
  if (!game.matchId) return <div className={className}>{content}</div>
  return (
    <a
      href={`/matches/${game.matchId}`}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(className, "transition-colors hover:bg-[var(--panel-selected)]")}
    >
      {content}
    </a>
  )
}
