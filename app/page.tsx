import { DocsSection } from "@/components/home/docs-section"
import { Hero } from "@/components/home/hero"
import { ReplaySection } from "@/components/home/replay-section"
import { StatsSection } from "@/components/home/stats-section"
import type { Metadata } from "next"

import { getHomeCounters, getLatestReplayHref, getStatsDemo, getVisitorCount } from "@/lib/home"

// Prerendered: every piece of data is cached (lib/home.ts), the visitor
// count for 15 minutes and the rest until the ETL ingests a match.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
}

export default async function Home() {
  const [counters, latestReplay, visitors, statsDemo] = await Promise.all([
    getHomeCounters(),
    getLatestReplayHref(),
    getVisitorCount(),
    getStatsDemo(),
  ])

  // Sections are divided by full-width hairlines (each draws its own top rule)
  // on one page background, rather than by changing colors.
  return (
    <main>
      <Hero counters={counters} latestReplay={latestReplay} visitors={visitors} />
      <ReplaySection latestReplay={latestReplay} />
      {statsDemo && <StatsSection demo={statsDemo} />}
      <DocsSection />
    </main>
  )
}
