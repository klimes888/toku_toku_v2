import {
  buildMenuEmbeddingDocument,
  buildStoreEmbeddingDocument,
  buildUserEmbeddingDocument,
  ClassificationService,
  EmbeddingPipeline,
  LocalAIClient,
  TranslationService,
} from '@repo/ai'
import { withTenant } from '@repo/database'
import type { MenuDTO, ReviewDTO, StoreDTO, UserPreferenceProfile } from '@repo/types'
import { getEnv } from '@repo/utils'

type StoredEmbeddingRecord =
  | {
      contentHash: string
      dimensions: number
      embedding: number[]
      model: string
      source: 'store'
      storeId: string
      text: string
    }
  | {
      contentHash: string
      dimensions: number
      embedding: number[]
      menuId: string
      model: string
      source: 'menu'
      text: string
    }
  | {
      contentHash: string
      dimensions: number
      embedding: number[]
      model: string
      source: 'user'
      text: string
      userId: string
    }

class InMemoryEmbeddingRepository {
  private readonly records = new Map<string, { contentHash: string; dimensions: number }>()

  async getContentHash(documentKey: string): Promise<string | null> {
    return this.records.get(documentKey)?.contentHash ?? null
  }

  async save(record: StoredEmbeddingRecord): Promise<void> {
    const documentKey =
      record.source === 'store'
        ? `store:${record.storeId}`
        : record.source === 'menu'
          ? `menu:${record.menuId}`
          : `user:${record.userId}`

    this.records.set(documentKey, {
      contentHash: record.contentHash,
      dimensions: record.dimensions,
    })

    console.log(
      '[ai-worker] saved embedding',
      JSON.stringify({
        key: documentKey,
        model: record.model,
        dimensions: record.dimensions,
        preview: record.embedding.slice(0, 5),
        textPreview: record.text.slice(0, 120),
      }),
    )
  }
}

function loadCrawlerSeed(): Array<{ reviews: ReviewDTO[]; store: StoreDTO }> {
  const store = withTenant('tenant_tokyo', {
    id: 'store-shibuya',
    name: 'Shibuya Sushi Lab',
    address: 'Shibuya, Tokyo',
    category: 'sushi omakase',
  })

  const reviews: ReviewDTO[] = [
    withTenant('tenant_tokyo', {
      id: 'review-shibuya-001',
      storeId: 'store-shibuya',
      authorName: 'Crawler Seed',
      rating: 5,
      body: 'Fresh fish, quiet counter seating, and a strong sake pairing course.',
    }),
    withTenant('tenant_tokyo', {
      id: 'review-shibuya-002',
      storeId: 'store-shibuya',
      authorName: 'Crawler Seed 2',
      rating: 4,
      body: 'Good for date nights and visitors looking for a premium sushi experience.',
    }),
  ]

  return [{ store, reviews }]
}

function loadMenuSeed(): MenuDTO[] {
  return [
    withTenant('tenant_tokyo', {
      id: 'menu-shibuya-001',
      storeId: 'store-shibuya',
      title: '특선 오마카세',
      description: '제철 생선과 사케 페어링으로 구성된 프리미엄 코스',
      price: 12000,
      currency: 'JPY',
    }),
  ]
}

function loadUserSeed(): UserPreferenceProfile {
  return withTenant('tenant_tokyo', {
    id: 'user-001',
    favoriteStoreIds: ['store-shibuya'],
    favoriteCategories: ['sushi', 'omakase'],
    favoriteKeywords: ['date night', 'sake pairing', 'counter seating'],
    recentReviewTexts: ['Quiet atmosphere, premium nigiri, and good for special occasions.'],
    locale: 'ko' as const,
  })
}

async function main() {
  const baseUrl = getEnv('LOCALAI_BASE_URL', 'http://localhost:8080')
  const embeddingModel = getEnv('LOCALAI_EMBEDDING_MODEL', 'bge-m3')
  const llmModel = getEnv('LOCALAI_LLM_MODEL', 'qwen2.5')

  const client = new LocalAIClient({ baseUrl })
  const repository = new InMemoryEmbeddingRepository()
  const pipeline = new EmbeddingPipeline({
    client,
    model: embeddingModel,
    repository,
  })
  const translationService = new TranslationService({
    client,
    model: llmModel,
  })
  const classificationService = new ClassificationService({
    client,
    model: llmModel,
  })

  const ready = await client.isReady()

  if (!ready) {
    throw new Error(`LocalAI is not ready at ${baseUrl}`)
  }

  const crawlerSeed = loadCrawlerSeed()
  const store = crawlerSeed[0]?.store
  const reviews = crawlerSeed[0]?.reviews ?? []
  const menu = loadMenuSeed()[0]
  const user = loadUserSeed()

  if (!store || !menu) {
    throw new Error('Failed to load AI worker seed data')
  }

  const documents = [
    ...crawlerSeed.map((input) => buildStoreEmbeddingDocument(input)),
    buildMenuEmbeddingDocument({ menu, store }),
    buildUserEmbeddingDocument({ profile: user, stores: [store] }),
  ]

  const result = await pipeline.run(documents)

  const translatedStoreName = await translationService.translateStoreName(store.name)
  const translatedMenu = await translationService.translateMenu({
    title: menu.title,
    description: menu.description,
    sourceLocale: 'ko',
  })
  const translatedReview = await translationService.translateReview(reviews[0]?.body ?? '')

  const categoryClassification = await classificationService.classifyStoreCategories({
    store,
    context: reviews.map((review) => review.body),
    candidateCategories: ['sushi', 'izakaya', 'ramen', 'fine dining', 'date night'],
  })
  const locationClassification = await classificationService.classifyLocationContext({
    store,
    context: ['near Shibuya station', 'high foot traffic at night'],
  })
  const attributeAnalysis = await classificationService.analyzeStoreAttributes({
    store,
    reviews: reviews.map((review) => review.body),
  })

  console.log('[ai-worker] pipeline completed', JSON.stringify(result))
  console.log('[ai-worker] translated store name', JSON.stringify(translatedStoreName))
  console.log('[ai-worker] translated menu', JSON.stringify(translatedMenu))
  console.log('[ai-worker] translated review', JSON.stringify(translatedReview))
  console.log('[ai-worker] category classification', JSON.stringify(categoryClassification))
  console.log('[ai-worker] location classification', JSON.stringify(locationClassification))
  console.log('[ai-worker] attribute analysis', JSON.stringify(attributeAnalysis))
}

main().catch((error) => {
  console.error('[ai-worker] pipeline failed')
  console.error(error)
  process.exitCode = 1
})
