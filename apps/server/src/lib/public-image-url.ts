import {
  buildS3ObjectUrl,
  getS3StorageConfig,
  normalizeS3ObjectKey,
} from './storage'

function isImageLike(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    ('filename' in value || 'thumbnailURL' in value || 'sizes' in value)
  )
}

export function resolvePublicImageUrl(src?: string | null): string {
  if (!src) return ''
  if (/^(data:|blob:)/.test(src)) return src
  if (src.startsWith('//')) return `https:${src}`

  const config = getS3StorageConfig()
  const key = normalizeS3ObjectKey(src, config.bucket)
  return buildS3ObjectUrl(config, key) ?? key
}

export function rewritePublicImageUrls<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => rewritePublicImageUrls(item)) as T
  }

  if (!isImageLike(value)) {
    if (typeof value !== 'object' || value === null) {
      return value
    }

    const next: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value)) {
      next[key] = rewritePublicImageUrls(entry)
    }
    return next as T
  }

  const next: Record<string, unknown> = { ...value }
  if (typeof next.url === 'string') {
    next.url = resolvePublicImageUrl(next.url)
  }
  if (typeof next.thumbnailURL === 'string') {
    next.thumbnailURL = resolvePublicImageUrl(next.thumbnailURL)
  }
  if (
    next.sizes &&
    typeof next.sizes === 'object' &&
    !Array.isArray(next.sizes)
  ) {
    const sizes: Record<string, unknown> = {}
    for (const [sizeName, sizeValue] of Object.entries(next.sizes)) {
      if (
        sizeValue &&
        typeof sizeValue === 'object' &&
        !Array.isArray(sizeValue)
      ) {
        const sizeDoc = { ...sizeValue } as Record<string, unknown>
        if (typeof sizeDoc.url === 'string') {
          sizeDoc.url = resolvePublicImageUrl(sizeDoc.url)
        }
        sizes[sizeName] = sizeDoc
      } else {
        sizes[sizeName] = sizeValue
      }
    }
    next.sizes = sizes
  }

  for (const [key, entry] of Object.entries(next)) {
    if (key === 'sizes' || key === 'url' || key === 'thumbnailURL') continue
    next[key] = rewritePublicImageUrls(entry)
  }

  return next as T
}
