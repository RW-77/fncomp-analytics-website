// Images live in the S3 bucket under these prefixes, each written by the ETL
// (or synced by hand, for event images and maps). A key outside them is
// never served, so the image route can't be used to read anything else in
// the bucket (replay files, for one).
const IMAGE_KEY_PATTERNS = [
  /^(cosmetics|weapons|augments)\/images\/(small\/)?[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*\.(webp|png|jpe?g)$/,
  /^static_items\/images\/[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*\.(webp|png|jpe?g)$/,
  /^assets\/event-images\/[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*\.(webp|png|jpe?g)$/,
  /^maps\/versions\/\d+\.\d{2}\/[a-z0-9_-]+\.webp$/,
]

export function isImageKey(key: string): boolean {
  return IMAGE_KEY_PATTERNS.some((pattern) => pattern.test(key))
}

// The one place an image's S3 key becomes the URL the browser loads. Today
// that's the /api/images proxy, a stable URL the browser and CDN cache; to
// serve images from a CloudFront domain instead, change only this function
// (and add the domain to next.config's images.remotePatterns for next/image).
// null for a missing key or one outside the image prefixes.
export function imageUrl(key: string | null | undefined): string | null {
  if (!key || !isImageKey(key)) return null
  return `/api/images/${key.split("/").map(encodeURIComponent).join("/")}`
}
