import { S3Client } from '@aws-sdk/client-s3'
import { getS3StorageConfig } from './config'

let cachedClient: S3Client | null = null

export function getS3Client(): S3Client {
  if (cachedClient) {
    return cachedClient
  }

  const config = getS3StorageConfig()

  cachedClient = new S3Client({
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle,
    region: config.region,
  })

  return cachedClient
}
