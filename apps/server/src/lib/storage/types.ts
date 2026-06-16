export type StorageObjectMetadata = {
  bucket: string
  contentType?: string
  checksum?: string
  contentLength?: number
  eTag?: string
  key: string
  url?: string
}

export type UploadObjectInput = {
  body: Buffer
  checksum?: string
  contentType?: string
  key: string
}

export type SignedUrlInput = {
  expiresIn?: number
  key: string
}

export type StorageService = {
  buildObjectUrl(key: string): string | undefined
  createSignedDownloadUrl(input: SignedUrlInput): Promise<string>
  createSignedUploadUrl(input: {
    contentType?: string
    expiresIn?: number
    key: string
  }): Promise<string>
  deleteObject(key: string): Promise<void>
  ensureBucketExists(): Promise<void>
  objectExists(key: string): Promise<boolean>
  uploadBuffer(input: UploadObjectInput): Promise<StorageObjectMetadata>
  uploadFile(
    key: string,
    filePath: string,
    contentType?: string,
  ): Promise<StorageObjectMetadata>
}
