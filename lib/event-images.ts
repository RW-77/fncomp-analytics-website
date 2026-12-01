import { imageUrl } from "@/lib/images"

/**
 * Helpers for rendering the event image associated with a tournament.
 *
 * `image_key` lives on the `events` table and stores the full S3 object
 * basename (including extension), e.g. `epicgames_S40_FNCSMajor1_Final_EU.jpg`.
 * The website resolves that to `assets/event-images/<image_key>` inside the
 * configured S3 bucket (BUCKET_NAME, expected to be `fortnite-tournament-objects`
 * in production), served through imageUrl() in lib/images.ts.
 *
 * When S3 is not configured (typical local dev), the image falls back to
 * `/images/<image_key>` so the asset can also be checked into `/public/images`.
 */

const EVENT_IMAGE_S3_PREFIX = "assets/event-images/"

const hasEventImageStorage = Boolean(
  process.env.BUCKET_NAME &&
    process.env.BUCKET_REGION &&
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY
)

/**
 * Resolves the path the browser should load for a tournament image. Returns
 * null when no image_key is set or it isn't a valid image key, so the UI can
 * render a placeholder.
 */
export function getTournamentImagePath(imageKey: string | null | undefined): string | null {
  const url = imageKey ? imageUrl(`${EVENT_IMAGE_S3_PREFIX}${imageKey}`) : null
  if (!url) return null
  return hasEventImageStorage ? url : `/images/${imageKey}`
}
