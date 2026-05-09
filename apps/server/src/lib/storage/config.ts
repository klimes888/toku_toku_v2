import { getEnv } from '@repo/utils'

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') {
    return fallback
  }

  return value.toLowerCase() === 'true'
}

export type S3StorageConfig = {
  accessKeyId: string
  bucket: string
  endpoint?: string
  forcePathStyle: boolean
  publicBaseUrl?: string
  region: string
  secretAccessKey: string
}

export function buildS3ObjectKey(args: {
  filename: string
  prefix?: string | null
}): string {
  return args.prefix ? `${args.prefix}/${args.filename}` : args.filename
}

export function getS3StorageConfig(): S3StorageConfig {
  const endpoint = process.env.S3_ENDPOINT?.trim() || undefined
  const publicBaseUrl = process.env.S3_PUBLIC_BASE_URL?.trim() || undefined

  return {
    accessKeyId: getEnv('S3_ACCESS_KEY'),
    bucket: getEnv('S3_BUCKET'),
    endpoint,
    forcePathStyle: parseBoolean(
      process.env.S3_FORCE_PATH_STYLE,
      Boolean(endpoint),
    ),
    publicBaseUrl,
    region: process.env.S3_REGION?.trim() || 'ap-northeast-1',
    secretAccessKey: getEnv('S3_SECRET_KEY'),
  }
}

export function buildS3ObjectUrl(
  config: Pick<
    S3StorageConfig,
    'bucket' | 'endpoint' | 'forcePathStyle' | 'publicBaseUrl'
  >,
  key: string,
): string | undefined {
  if (config.publicBaseUrl) {
    const url = new URL(config.publicBaseUrl)
    const normalizedBasePath = url.pathname.replace(/\/$/, '')
    const bucketPath = `/${config.bucket}`
    const hasBucketPath =
      normalizedBasePath === bucketPath ||
      normalizedBasePath.endsWith(bucketPath)

    url.pathname = hasBucketPath
      ? `${normalizedBasePath}/${key}`.replace(/\/{2,}/g, '/')
      : `${normalizedBasePath}${bucketPath}/${key}`.replace(/\/{2,}/g, '/')

    return url.toString().replace(/\/$/, '')
  }

  if (!config.endpoint) {
    return undefined
  }

  const endpoint = config.endpoint.replace(/\/$/, '')
  if (config.forcePathStyle) {
    return `${endpoint}/${config.bucket}/${key}`
  }

  const url = new URL(endpoint)
  return `${url.protocol}//${config.bucket}.${url.host}/${key}`
}
