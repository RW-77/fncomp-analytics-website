import 'server-only'

import {
    S3Client,
    GetObjectCommand,
    NoSuchKey,
} from '@aws-sdk/client-s3'
import type { ReplayMapDefinition } from '@/lib/replay/map-projection'
import type { MatchEngagements } from '@/lib/replay/engagements'
import type { ZonePhase } from '@/lib/replay/engine'
import { imageUrl } from '@/lib/images'
import type { ItemInfo, MatchInventory, MatchMetadata, PlayerSkin } from '@/lib/replay/types'

const {
    BUCKET_NAME,
    BUCKET_REGION,
    AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY,
} = process.env;

if (!BUCKET_REGION || !AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY) {
    throw new Error('Missing environment variables');
}

const s3Client = new S3Client({
    region: BUCKET_REGION,
    credentials: {
        accessKeyId: AWS_ACCESS_KEY_ID,
        secretAccessKey: AWS_SECRET_ACCESS_KEY,
    },
});

export type MapAssets = {
    definition: ReplayMapDefinition
    imageUrl: string
}

// Leaderboard placements keyed by the replay's own team ids (metadata
// index_to_team), matched through the teams' members.
export function placementsByReplayTeam(
    metadata: MatchMetadata,
    placements: { placement: number; memberIds: string[] }[],
): Record<string, number> {
    const out: Record<string, number> = {}
    for (const { placement, memberIds } of placements) {
        for (const id of memberIds) {
            const index = metadata.player_to_index?.[id]
            const team = index === undefined ? undefined : metadata.index_to_team?.[String(index)]
            if (team !== undefined) {
                out[String(team)] = placement
                break
            }
        }
    }
    return out
}

// Gives each player's cosmetic its image URL (see imageUrl in lib/images.ts).
export function withSkinImages(
    skins: Record<string, { cosmeticId: string; name: string | null; imageKey: string | null }>,
): Record<string, PlayerSkin> {
    const out: Record<string, PlayerSkin> = {}
    for (const [playerId, { cosmeticId, name, imageKey }] of Object.entries(skins)) {
        out[playerId] = { cosmeticId, name, imageUrl: imageUrl(imageKey) }
    }
    return out
}

// Gives each item its image URL.
export function withItemImages(
    catalog: Record<string, Omit<ItemInfo, 'imageUrl'> & { imageKey: string | null }>,
): Record<string, ItemInfo> {
    const out: Record<string, ItemInfo> = {}
    for (const [itemId, { imageKey, ...info }] of Object.entries(catalog)) {
        out[itemId] = { ...info, imageUrl: imageUrl(imageKey) }
    }
    return out
}

export async function getMapAssets(
    buildMajor: number,
    buildMinor: number,
    modeId: string = 'br',
): Promise<MapAssets | null> {
    const versionPath = `${buildMajor}.${String(buildMinor).padStart(2, '0')}`
    const definitionKey = `maps/versions/${versionPath}/${modeId}.json`

    try {
        const defResponse = await s3Client.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: definitionKey }))
        if (!defResponse.Body) return null
        const definition = JSON.parse(await defResponse.Body.transformToString()) as ReplayMapDefinition
        const mapImageUrl = imageUrl(`maps/versions/${versionPath}/${modeId}.webp`)
        return mapImageUrl ? { definition, imageUrl: mapImageUrl } : null
    } catch (e) {
        if (e instanceof NoSuchKey) return null
        throw e
    }
}

// An image's bytes, streamed from S3, for the /api/images proxy; null when
// the key has no object. Callers check the key with isImageKey first.
export async function getImageObject(
    key: string,
): Promise<{ body: ReadableStream; contentType: string | undefined; contentLength: number | undefined } | null> {
    try {
        const response = await s3Client.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }))
        if (!response.Body) return null
        return {
            body: response.Body.transformToWebStream(),
            contentType: response.ContentType,
            contentLength: response.ContentLength,
        }
    } catch (e) {
        if (e instanceof NoSuchKey) return null
        throw e
    }
}

// The match's timeline metadata, written by the ETL's timeline asset. null
// when the match has no timeline yet, or the file lacks what the replay needs.
export async function getMatchMetadata(matchId: string): Promise<MatchMetadata | null> {
    const key = `replays/matches/${matchId}/metadata.json`;
    try {
        const response = await s3Client.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
        if (!response.Body) return null;
        const metadata: unknown = JSON.parse(await response.Body.transformToString());
        return isReplayMetadata(metadata) ? metadata : null;
    } catch (e) {
        if (e instanceof NoSuchKey) return null;
        throw e;
    }
}

function isReplayMetadata(value: unknown): value is MatchMetadata {
    const m = value as Partial<MatchMetadata> | null;
    return (
        typeof m?.match_id === 'string' &&
        typeof m.hz === 'number' && m.hz > 0 &&
        typeof m.interval_seconds === 'number' && m.interval_seconds > 0 &&
        typeof m.player_to_index === 'object' && m.player_to_index !== null
    );
}

// The match's inventory file, written by the ETL's inventory asset. null when
// the match hasn't been processed for inventory yet.
export async function getMatchInventory(matchId: string): Promise<MatchInventory | null> {
    const key = `replays/matches/${matchId}/inventory.json`;
    try {
        const response = await s3Client.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
        if (!response.Body) return null;
        return JSON.parse(await response.Body.transformToString()) as MatchInventory;
    } catch (e) {
        if (e instanceof NoSuchKey) return null;
        throw e;
    }
}

// The match's storm phases (zones.json, written with the timeline). null when
// the match has none.
export async function getMatchZones(matchId: string): Promise<ZonePhase[] | null> {
    const key = `replays/matches/${matchId}/zones.json`;
    try {
        const response = await s3Client.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
        if (!response.Body) return null;
        const zones: unknown = JSON.parse(await response.Body.transformToString());
        return Array.isArray(zones) ? (zones as ZonePhase[]) : null;
    } catch (e) {
        if (e instanceof NoSuchKey) return null;
        throw e;
    }
}

// The match's engagements file, written by the ETL's engagements asset. null
// when the match hasn't been processed for engagements yet.
export async function getMatchEngagements(matchId: string): Promise<MatchEngagements | null> {
    const key = `replays/matches/${matchId}/engagements.json`;
    try {
        const response = await s3Client.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
        if (!response.Body) return null;
        return JSON.parse(await response.Body.transformToString()) as MatchEngagements;
    } catch (e) {
        if (e instanceof NoSuchKey) return null;
        throw e;
    }
}
