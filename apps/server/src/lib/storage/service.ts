import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { getS3Client } from './client'
import { buildS3ObjectUrl, getS3StorageConfig } from './config'
import type {
  SignedUrlInput,
  StorageObjectMetadata,
  StorageService,
  UploadObjectInput,
} from './types'

export class S3StorageService implements StorageService {
  private readonly client = getS3Client()

  private readonly config = getS3StorageConfig()

  async ensureBucketExists(): Promise<void> {
    try {
      await this.client.send(
        new HeadBucketCommand({
          Bucket: this.config.bucket,
        }),
      )
    } catch (error) {
      if (!isMissingBucketError(error)) {
        throw error
      }

      await this.client.send(
        new CreateBucketCommand({
          Bucket: this.config.bucket,
        }),
      )
    }
  }

  async objectExists(key: string): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.config.bucket,
          Key: key,
        }),
      )
      return true
    } catch (error) {
      if (!isMissingObjectError(error)) {
        throw error
      }

      return false
    }
  }

  async uploadBuffer(input: UploadObjectInput): Promise<StorageObjectMetadata> {
    const checksum = input.checksum ?? createSha256(input.body)

    const result = await this.client.send(
      new PutObjectCommand({
        Body: input.body,
        Bucket: this.config.bucket,
        ContentType: input.contentType,
        Key: input.key,
        Metadata: {
          checksum,
        },
      }),
    )

    return {
      bucket: this.config.bucket,
      checksum,
      contentLength: input.body.byteLength,
      contentType: input.contentType,
      eTag: result.ETag,
      key: input.key,
      url: this.buildObjectUrl(input.key),
    }
  }

  async uploadFile(
    key: string,
    filePath: string,
    contentType?: string,
  ): Promise<StorageObjectMetadata> {
    const body = await readFile(filePath)
    const checksum = createSha256(body)
    const filename = path.basename(filePath)

    const result = await this.client.send(
      new PutObjectCommand({
        Body: body,
        Bucket: this.config.bucket,
        ContentType: contentType,
        Key: key,
        Metadata: {
          checksum,
          originalFilename: filename,
        },
      }),
    )

    return {
      bucket: this.config.bucket,
      checksum,
      contentLength: body.byteLength,
      contentType,
      eTag: result.ETag,
      key,
      url: this.buildObjectUrl(key),
    }
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
      }),
    )
  }

  async createSignedDownloadUrl(input: SignedUrlInput): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.config.bucket,
        Key: input.key,
      }),
      {
        expiresIn: input.expiresIn ?? 3600,
      },
    )
  }

  async createSignedUploadUrl(input: {
    contentType?: string
    expiresIn?: number
    key: string
  }): Promise<string> {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: input.key,
        ContentType: input.contentType,
      }),
      {
        expiresIn: input.expiresIn ?? 3600,
      },
    )
  }

  buildObjectUrl(key: string): string | undefined {
    return buildS3ObjectUrl(this.config, key)
  }
}

export function createSha256(value: Buffer): string {
  return createHash('sha256').update(value).digest('hex')
}

function isMissingBucketError(error: unknown): boolean {
  const errorName = getErrorName(error)
  const statusCode = getStatusCode(error)

  return (
    statusCode === 404 ||
    errorName === 'NotFound' ||
    errorName === 'NoSuchBucket'
  )
}

function isMissingObjectError(error: unknown): boolean {
  const errorName = getErrorName(error)
  const statusCode = getStatusCode(error)

  return (
    statusCode === 404 || errorName === 'NotFound' || errorName === 'NoSuchKey'
  )
}

function getErrorName(error: unknown): string | undefined {
  if (!(error instanceof Error)) {
    return undefined
  }

  return error.name
}

function getStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object' || !('$metadata' in error)) {
    return undefined
  }

  const metadata = error.$metadata
  if (
    !metadata ||
    typeof metadata !== 'object' ||
    !('httpStatusCode' in metadata)
  ) {
    return undefined
  }

  const statusCode = metadata.httpStatusCode
  return typeof statusCode === 'number' ? statusCode : undefined
}

let cachedService: S3StorageService | null = null

export function getS3StorageService(): S3StorageService {
  if (cachedService) {
    return cachedService
  }

  cachedService = new S3StorageService()
  return cachedService
}
