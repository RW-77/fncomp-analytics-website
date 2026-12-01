import { NextResponse } from "next/server"

import { isImageKey } from "@/lib/images"
import { getImageObject } from "@/lib/replay/match-data"

// Every image the site shows from S3 (cosmetics, item icons, event images,
// map images), streamed at a stable URL so browsers and the CDN cache it.
// URLs are built by imageUrl() in lib/images.ts; the key is the S3 key.

// Map images (~2 MB) rarely change once synced but can be re-synced, hence a
// day in the browser. Event images are named per event and never change.
// Cosmetic and item icons are re-downloaded by the ETL only rarely.
function cacheControl(key: string): string {
  if (key.startsWith("maps/"))
    return "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400"
  if (key.startsWith("assets/event-images/")) return "public, max-age=31536000, immutable"
  return "public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400"
}

const CONTENT_TYPES: Record<string, string> = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
}

export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/")
  if (!isImageKey(key)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }
  try {
    const image = await getImageObject(key)
    if (!image) return NextResponse.json({ error: "Not found" }, { status: 404 })
    const extension = key.slice(key.lastIndexOf(".") + 1).toLowerCase()
    const headers: Record<string, string> = {
      "Content-Type": image.contentType ?? CONTENT_TYPES[extension] ?? "application/octet-stream",
      "Cache-Control": cacheControl(key),
    }
    if (image.contentLength !== undefined) headers["Content-Length"] = String(image.contentLength)
    return new Response(image.body, { headers })
  } catch (err) {
    console.error(`Failed to load image ${key}`, err)
    return NextResponse.json({ error: "Failed to load image" }, { status: 500 })
  }
}
