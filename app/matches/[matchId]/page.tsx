import type { Metadata } from "next"
import { cacheLife, cacheTag } from "next/cache"
import { notFound } from "next/navigation"

import { prisma } from "@/lib/prisma"
import { getReplayPayload } from "@/lib/replay/replay-payload"
import { getMatchSummary, type MatchSummary } from "@/lib/stats"
import { MatchWorkspace, type MatchHeaderInfo } from "@/components/replay/match-workspace"

type PageProps = {
  params: Promise<{ matchId: string }>
}

// Osirion match ids: 32 lowercase hex characters, unique across tournaments.
const MATCH_ID = /^[0-9a-f]{32}$/

// How many of the latest matches are prerendered at build; the rest render on
// their first visit and are cached from then on.
const PRERENDERED_MATCHES = 50

export async function generateStaticParams() {
  const matches = await prisma.matches.findMany({
    orderBy: [{ start_time: { sort: "desc", nulls: "last" } }, { match_id: "asc" }],
    select: { match_id: true },
    take: PRERENDERED_MATCHES,
  })
  return matches.map((m) => ({ matchId: m.match_id }))
}

// A replay never changes once built, so the lookup is cached for good under
// match:{id}, and under its tournament's tag too: its number ("Match 3")
// depends on the tournament's other games. An unknown id is retried within
// minutes, in case the ETL is about to add it.
async function findMatch(matchId: string): Promise<MatchSummary | null> {
  "use cache"
  cacheTag(`match:${matchId}`)
  const match = MATCH_ID.test(matchId) ? await getMatchSummary(matchId) : null
  if (!match) {
    cacheLife("minutes")
    return null
  }
  if (match.tournamentId) cacheTag(`tournament:${match.tournamentId}`)
  cacheLife("max")
  return match
}

function matchTitle(match: MatchSummary): string {
  return match.number === null ? "Match" : `Match ${match.number}`
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { matchId } = await params
  const match = await findMatch(matchId)
  if (!match) return { title: "Match not found" }
  const title = [matchTitle(match), match.tournamentTitle].filter(Boolean).join(" · ")
  const description =
    `2D replay of ${[matchTitle(match), match.tournamentTitle, match.regionCode].filter(Boolean).join(", ")}: ` +
    "every fight detected and graded, with each player's health, inventory and stats as the game played out."
  return {
    title,
    description,
    alternates: { canonical: `/matches/${matchId}` },
    openGraph: { title, description, url: `/matches/${matchId}` },
  }
}

export default async function MatchPage({ params }: PageProps) {
  const { matchId } = await params
  // The replay payload doesn't depend on the lookup, so both load at once.
  const [match, replay] = await Promise.all([
    findMatch(matchId),
    MATCH_ID.test(matchId) ? getReplayPayload(matchId) : null,
  ])
  if (!match) notFound()

  // Back to the matches list showing this match's region and day.
  const back = new URLSearchParams()
  if (match.regionCode) back.set("region", match.regionCode)
  if (match.dayIndex !== null) back.set("day", String(match.dayIndex))

  const header: MatchHeaderInfo = {
    tournament: match.tournamentTitle,
    details: [match.regionCode, match.dayIndex !== null ? `Day ${match.dayIndex}` : null].filter(
      (d): d is string => d !== null,
    ),
    startTime: match.startTime?.toISOString() ?? null,
    title: matchTitle(match),
    backHref: match.tournamentId
      ? `/tournaments/${match.tournamentId}/matches${back.size ? `?${back}` : ""}`
      : "/tournaments",
  }

  // Keyed by match, so moving to another match starts a fresh replay rather
  // than carrying this one's state over.
  return <MatchWorkspace key={matchId} matchId={matchId} header={header} replay={replay} />
}
