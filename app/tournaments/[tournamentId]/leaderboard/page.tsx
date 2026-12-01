import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

import { tournamentTabMetadata } from "@/lib/seo"
import { getLeaderboardData, resolveTournamentView, tournamentTabHref } from "@/lib/tournament-view"

import { TournamentTableSkeleton } from "../tournament-table-skeleton"
import { LeaderboardClient } from "./leaderboard-client"

type PageProps = {
  params: Promise<{ tournamentId: string }>
  searchParams: Promise<{ region?: string | string[]; day?: string | string[] }>
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tournamentId: string }>
}): Promise<Metadata> {
  const { tournamentId } = await params
  return tournamentTabMetadata(tournamentId, "leaderboard")
}

// The tab's content depends on ?region and ?day, so it renders at request
// time behind the skeleton; the layout around it is prerendered.
export default function LeaderboardPage({ params, searchParams }: PageProps) {
  return (
    <Suspense fallback={<TournamentTableSkeleton />}>
      <Leaderboard params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function Leaderboard({ params, searchParams }: PageProps) {
  const { tournamentId } = await params
  const { region, day } = await searchParams
  const view = await resolveTournamentView(tournamentId, region, day)
  if (!view) notFound()
  if (!view.canonical) redirect(tournamentTabHref(tournamentId, "leaderboard", view))

  const data = await getLeaderboardData(tournamentId, view.region, view.day)

  // Remount (reset the scrubber to Cumulative) when the region/day selection changes.
  return <LeaderboardClient key={`${view.region ?? "all"}:${view.day ?? "all"}`} data={data} />
}
