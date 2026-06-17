type PublicStorageConfig = {
  bucket?: string
  endpoint?: string
  forcePathStyle: boolean
  publicBaseUrl?: string
  serverBaseUrl?: string
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') {
    return fallback
  }

  return value.toLowerCase() === 'true'
}

function getPublicStorageConfig(): PublicStorageConfig {
  return {
    bucket: process.env.NEXT_PUBLIC_S3_BUCKET?.trim() || undefined,
    endpoint: process.env.NEXT_PUBLIC_S3_ENDPOINT?.trim() || undefined,
    forcePathStyle: parseBoolean(
      process.env.NEXT_PUBLIC_S3_FORCE_PATH_STYLE,
      Boolean(process.env.NEXT_PUBLIC_S3_ENDPOINT),
    ),
    publicBaseUrl:
      process.env.NEXT_PUBLIC_S3_PUBLIC_BASE_URL?.trim() || undefined,
    serverBaseUrl: process.env.NEXT_PUBLIC_SERVER_URL?.replace(/\/$/, ''),
  }
}

function buildPublicObjectUrl(
  config: PublicStorageConfig,
  key: string,
): string | undefined {
  if (config.publicBaseUrl) {
    const url = new URL(config.publicBaseUrl)
    const normalizedBasePath = url.pathname.replace(/\/$/, '')
    const bucketPath = config.bucket ? `/${config.bucket}` : ''
    const hasBucketPath =
      bucketPath &&
      (normalizedBasePath === bucketPath ||
        normalizedBasePath.endsWith(bucketPath))

    url.pathname = hasBucketPath
      ? `${normalizedBasePath}/${key}`.replace(/\/{2,}/g, '/')
      : bucketPath
        ? `${normalizedBasePath}${bucketPath}/${key}`.replace(/\/{2,}/g, '/')
        : `${normalizedBasePath}/${key}`.replace(/\/{2,}/g, '/')

    return url.toString().replace(/\/$/, '')
  }

  if (!config.endpoint || !config.bucket) {
    return undefined
  }

  const endpoint = config.endpoint.replace(/\/$/, '')
  if (config.forcePathStyle) {
    return `${endpoint}/${config.bucket}/${key}`
  }

  const url = new URL(endpoint)
  return `${url.protocol}//${config.bucket}.${url.host}/${key}`
}

export function resolvePublicImageUrl(src?: string | null): string {
  if (!src) return ''
  if (/^(https?:|data:|blob:)/.test(src)) return src
  if (src.startsWith('//')) return `https:${src}`

  const config = getPublicStorageConfig()
  const storageUrl = buildPublicObjectUrl(config, src)
  if (storageUrl) return storageUrl

  if (config.serverBaseUrl) {
    return `${config.serverBaseUrl}/${src.replace(/^\/+/, '')}`
  }

  return src
}
