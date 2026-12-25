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
    <div className={`page-x pb-8 ${lato.variable} ${plexMono.variable}`}>
      {/* One row: back, title and dates, then region and day at the right end.
          Each wraps to its own row when there isn't room. */}
      <header className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 pt-3 pb-4">
        <div className="flex min-w-0 items-center gap-1.5">
          <Link
            href="/tournaments"
            aria-label="All tournaments"
            title="All tournaments"
            className="-ml-1.5 grid size-7 shrink-0 place-items-center rounded-ctl text-ink-2 transition-colors hover:bg-raised hover:text-ink focus-visible:outline-2 focus-visible:outline-white"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <h1 className="min-w-0 font-title text-[28px] leading-[1.2] font-extrabold tracking-[-0.015em] text-ink">
            {shell.title}
          </h1>
        </div>
        <TournamentMeta eventWindows={shell.eventWindows} />
        <RegionDayToggles
          availableRegions={shell.availableRegions}
          regionToDays={shell.regionToDays}
          allDays={shell.allDays}
        />
      </header>

      {/* Primary view switcher */}
      <TournamentTabNav tournamentId={tournamentId} hasLeaderboard={shell.hasLeaderboard} />

      {children}
    </div>
  )
}
