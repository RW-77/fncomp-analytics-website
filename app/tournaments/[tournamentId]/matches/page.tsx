import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

import { tournamentTabMetadata } from "@/lib/seo"
import {
  getTournamentMatchCards,
  resolveTournamentView,
  tournamentTabHref,
} from "@/lib/tournament-view"
import { MatchCard } from "@/components/matches/match-card"

import { TournamentTableSkeleton } from "../tournament-table-skeleton"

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
  return tournamentTabMetadata(tournamentId, "matches")
}

// The tab's content depends on ?region and ?day, so it renders at request
// time behind the skeleton; the layout around it is prerendered.
export default function MatchesPage({ params, searchParams }: PageProps) {
  return (
    <Suspense fallback={<TournamentTableSkeleton />}>
      <Matches params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function Matches({ params, searchParams }: PageProps) {
  const { tournamentId } = await params
  const { region, day } = await searchParams
  const view = await resolveTournamentView(tournamentId, region, day)
  if (!view) notFound()
  if (!view.canonical) redirect(tournamentTabHref(tournamentId, "matches", view))

  const { cards, maps } = await getTournamentMatchCards(tournamentId, view.region, view.day)

  if (cards.length === 0) {
    return (
      <div className="rounded-[3px] bg-[var(--panel)] px-4 py-10 text-center text-sm text-slate-500">
        No matches yet.
      </div>
    )
  }

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
      {cards.map((card) => (
        <MatchCard key={card.matchId} card={card} map={card.mapKey ? maps[card.mapKey] : null} />
      ))}
    </div>
  )
}
