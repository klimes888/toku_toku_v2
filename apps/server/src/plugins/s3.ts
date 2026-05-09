import { s3Storage } from '@payloadcms/storage-s3'
import {
  buildS3ObjectKey,
  buildS3ObjectUrl,
  getS3StorageConfig,
} from '@/lib/storage'

const isS3StorageEnabled = Boolean(
  process.env.S3_BUCKET &&
  process.env.S3_ACCESS_KEY &&
  process.env.S3_SECRET_KEY,
)
const s3StorageConfig = isS3StorageEnabled ? getS3StorageConfig() : null
const imageStorageCollectionOptions = s3StorageConfig
  ? {
      ...(s3StorageConfig.publicBaseUrl
        ? {
            disablePayloadAccessControl: true as const,
            generateFileURL: ({
              filename,
              prefix,
            }: {
              filename: string
              prefix?: string
            }) => {
              const key = buildS3ObjectKey({ filename, prefix })
              return buildS3ObjectUrl(s3StorageConfig, key) ?? key
            },
          }
        : {}),
    }
  : null

export const s3Plugin = s3StorageConfig
  ? [
      s3Storage({
        bucket: s3StorageConfig.bucket,
        collections: {
          images: {
            prefix: '',
            ...(imageStorageCollectionOptions ?? {}),
          },
        },
        config: {
          credentials: {
            accessKeyId: s3StorageConfig.accessKeyId,
            secretAccessKey: s3StorageConfig.secretAccessKey,
          },
          endpoint: s3StorageConfig.endpoint,
          forcePathStyle: s3StorageConfig.forcePathStyle,
          region: s3StorageConfig.region,
        },
        enabled: true,
      }),
    ]
  : []
