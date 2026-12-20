import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { notFound } from "next/navigation"

import { prisma } from "@/lib/prisma"
import { getTournamentShell } from "@/lib/tournament-view"

import { lato, plexMono } from "./table-fonts"
import { RegionDayToggles, TournamentMeta, TournamentTabNav } from "./tournament-nav"

type LayoutProps = {
  params: Promise<{ tournamentId: string }>
  children: React.ReactNode
}

// Every tournament's shell is prerendered at build. One added later (the ETL
// inserts it days before it starts) is rendered on its first visit.
export async function generateStaticParams() {
  const tournaments = await prisma.event_windows.findMany({
    where: { tournament_id: { not: null } },
    select: { tournament_id: true },
    distinct: ["tournament_id"],
  })
  return tournaments.map((t) => ({ tournamentId: t.tournament_id! }))
}

// The header, tab nav and region/day toggles. Depends only on the route
// params, so it's part of the prerendered shell; the pieces that read
// ?region and ?day stream in inside their own <Suspense> (tournament-nav.tsx).
export default async function TournamentLayout({ params, children }: LayoutProps) {
  const { tournamentId } = await params
  const shell = await getTournamentShell(tournamentId)
  if (!shell) notFound()

  return (
    <div className={`page-x py-6 ${lato.variable} ${plexMono.variable}`}>
      {/* Header — integrated into the page, no card */}
      <header className="mb-4">
        <Link
          href="/tournaments"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-slate-200"
        >
          <ArrowLeft className="size-3.5" />
          Tournaments
        </Link>

        <RegionDayToggles
          availableRegions={shell.availableRegions}
          regionToDays={shell.regionToDays}
          allDays={shell.allDays}
        />

        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-4xl [font-family:var(--font-onest)]">
          {shell.title}
        </h1>

        <TournamentMeta eventWindows={shell.eventWindows} />
      </header>

      {/* Primary view switcher */}
      <TournamentTabNav tournamentId={tournamentId} hasLeaderboard={shell.hasLeaderboard} />

      {children}
    </div>
  )
}
