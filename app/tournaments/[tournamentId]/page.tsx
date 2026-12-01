import { Suspense } from "react"
import { notFound, redirect } from "next/navigation"

import { resolveTournamentView, tournamentTabHref } from "@/lib/tournament-view"

import { TournamentTableSkeleton } from "./tournament-table-skeleton"

type PageProps = {
  params: Promise<{ tournamentId: string }>
  searchParams: Promise<{ region?: string | string[]; day?: string | string[] }>
}

// /tournaments/{id} lands on the leaderboard, or the players tab when there's
// no leaderboard, at the canonical region and day.
export default function TournamentPage({ params, searchParams }: PageProps) {
  return (
    <Suspense fallback={<TournamentTableSkeleton />}>
      <LandingRedirect params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function LandingRedirect({ params, searchParams }: PageProps) {
  const { tournamentId } = await params
  const { region, day } = await searchParams
  const view = await resolveTournamentView(tournamentId, region, day)
  if (!view) notFound()
  return redirect(
    tournamentTabHref(tournamentId, view.shell.hasLeaderboard ? "leaderboard" : "players", view),
  )
}
