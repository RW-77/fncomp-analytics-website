import 'server-only'

import { cacheLife, cacheTag } from 'next/cache'

import {
    getMapAssets,
    getMatchMetadata,
    placementsByReplayTeam,
    withSkinImages,
} from '@/lib/replay/match-data'
import type { ReplayPayload } from '@/lib/replay/types'
import { prisma } from '@/lib/prisma'
import { getMatchBuildVersion, getMatchLoadouts, getMatchPlacements } from '@/lib/stats'

// null when the match has no timeline (yet). Skins and placements are
// decoration: if they fail to load, the replay comes without them.
//
// Cached for good under match:{id} (the ETL revalidates it when it builds or
// rebuilds the match) and its tournament's tag (placements come from the
// leaderboard, which can be corrected later), except a missing timeline or a
// failed decoration, which are retried within minutes.
export async function getReplayPayload(matchId: string): Promise<ReplayPayload | null> {
    'use cache'
    cacheTag(`match:${matchId}`)
    let degraded = false
    const [match, metadata, buildVersion, loadouts, placements] = await Promise.all([
        prisma.matches.findUnique({
            where: { match_id: matchId },
            select: { event_windows: { select: { tournament_id: true } } },
        }),
        getMatchMetadata(matchId),
        getMatchBuildVersion(matchId),
        getMatchLoadouts(matchId)
            .then(({ skins, pickaxes }) => ({
                skins: withSkinImages(skins),
                pickaxes: withSkinImages(pickaxes),
            }))
            .catch((err) => {
                console.error(`Failed to load loadouts for match ${matchId}`, err)
                degraded = true
                return { skins: {}, pickaxes: {} }
            }),
        getMatchPlacements(matchId).catch((err) => {
            console.error(`Failed to load placements for match ${matchId}`, err)
            degraded = true
            return []
        }),
    ])
    const tournamentId = match?.event_windows.tournament_id
    if (tournamentId) cacheTag(`tournament:${tournamentId}`)
    if (!metadata) {
        cacheLife('minutes')
        return null
    }
    if (degraded) cacheLife('minutes')
    else cacheLife('max')

    const mapAssets = buildVersion
        ? await getMapAssets(buildVersion.build_major, buildVersion.build_minor, buildVersion.mode_id ?? undefined)
        : null

    return {
        metadata,
        mapDefinition: mapAssets?.definition ?? null,
        mapImageUrl: mapAssets?.imageUrl ?? null,
        skins: loadouts.skins,
        pickaxes: loadouts.pickaxes,
        placements: placementsByReplayTeam(metadata, placements),
    }
}
