import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

import { tournamentTabMetadata } from "@/lib/seo"
import { getInitialPlayerStats, resolveTournamentView, tournamentTabHref } from "@/lib/tournament-view"

import { TournamentTableSkeleton } from "../tournament-table-skeleton"
import TournamentStatsClient from "../tournamentStatsClient"

type PageProps = {
  params: Promise<{ tournamentId: string }>
  searchParams: Promise<{ region?: string | string[]; day?: string | string[] }>
}

export async function generateMetadata({ params }: { params: Promise<{ tournamentId: string }> }): Promise<Metadata> {
  const { tournamentId } = await params
  return tournamentTabMetadata(tournamentId, "players")
}

// The tab's content depends on ?region and ?day, so it renders at request
// time behind the skeleton; the layout around it is prerendered.
export default function PlayersPage({ params, searchParams }: PageProps) {
  return (
    <Suspense fallback={<TournamentTableSkeleton />}>
      <Players params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function Players({ params, searchParams }: PageProps) {
  const { tournamentId } = await params
  const { region, day } = await searchParams
  const view = await resolveTournamentView(tournamentId, region, day)
  if (!view) notFound()
  if (!view.canonical) redirect(tournamentTabHref(tournamentId, "players", view))

  // Only the opening table is cached; filter changes fetch /api/stats.
  const { matches, weapons, rows } = await getInitialPlayerStats(tournamentId, view.region, view.day)

  return (
    <TournamentStatsClient
      key={`${view.region ?? "all"}-${view.day ?? "none"}`}
      tournamentId={tournamentId}
      region={view.region}
      day={view.day}
      matches={matches}
      weapons={weapons}
      initialData={rows}
    />
  )
}
