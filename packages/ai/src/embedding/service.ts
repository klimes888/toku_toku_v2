import type {
  MenuEmbeddingDocument,
  StoreEmbeddingDocument,
  UserEmbeddingDocument,
} from './documents'
import { LocalAIClient } from '../localai-client'

export type EmbeddingDocument = StoreEmbeddingDocument | MenuEmbeddingDocument | UserEmbeddingDocument

export type EmbeddingRecord = EmbeddingDocument & {
  dimensions: number
  embedding: number[]
  model: string
}

export interface EmbeddingRepository {
  getContentHash(documentKey: string): Promise<string | null>
  save(record: EmbeddingRecord): Promise<void>
}

export interface EmbeddingPipelineOptions {
  client: LocalAIClient
  model: string
  repository: EmbeddingRepository
}

export class EmbeddingPipeline {
  private readonly client: LocalAIClient
  private readonly model: string
  private readonly repository: EmbeddingRepository

  constructor(options: EmbeddingPipelineOptions) {
    this.client = options.client
    this.model = options.model
    this.repository = options.repository
  }

  private getDocumentKey(document: EmbeddingDocument): string {
    if ('storeId' in document && document.source === 'store') {
      return `store:${document.storeId}`
    }

    if ('menuId' in document) {
      return `menu:${document.menuId}`
    }

    return `user:${document.userId}`
  }

  async run(documents: EmbeddingDocument[]): Promise<{
    created: number
    skipped: number
  }> {
    let created = 0
    let skipped = 0

    for (const document of documents) {
      const documentKey = this.getDocumentKey(document)
      const currentHash = await this.repository.getContentHash(documentKey)

      if (currentHash === document.contentHash) {
        skipped += 1
        continue
      }

      const [embedding] = await this.client.createEmbeddings(this.model, [document.text])

      if (!embedding) {
        throw new Error(`LocalAI returned an empty embedding payload for ${documentKey}`)
      }

      await this.repository.save({
        ...document,
        model: this.model,
        embedding,
        dimensions: embedding.length,
      })

      created += 1
    }

    return {
      created,
      skipped,
    }
  }
}
