import type {
  StoreAttributeAnalysis,
  StoreCategoryClassification,
  StoreDTO,
  StoreLocationClassification,
} from '@repo/types'

import { parseJsonObject } from '../json'
import { LocalAIClient } from '../localai-client'

export interface ClassificationServiceOptions {
  client: LocalAIClient
  model: string
}

interface CategoryResponse {
  categories: string[]
  confidence: number
  reason: string
}

interface LocationResponse {
  confidence: number
  labels: string[]
  neighborhood?: string
  reason: string
}

interface AttributeResponse {
  ambienceTags: string[]
  attributes: string[]
  confidence: number
  summary: string
  visitOccasions: string[]
}

function buildStorePrompt(store: StoreDTO, context?: string[]): string {
  const parts = [
    `name: ${store.name}`,
    store.address ? `address: ${store.address}` : null,
    store.category ? `category_hint: ${store.category}` : null,
    context?.length ? `extra_context:\n- ${context.join('\n- ')}` : null,
  ].filter((value): value is string => value !== null)

  return parts.join('\n')
}

export class ClassificationService {
  private readonly client: LocalAIClient
  private readonly model: string

  constructor(options: ClassificationServiceOptions) {
    this.client = options.client
    this.model = options.model
  }

  async classifyStoreCategories(options: {
    candidateCategories: string[]
    context?: string[]
    store: StoreDTO
  }): Promise<StoreCategoryClassification> {
    const response = await this.client.createChatCompletion({
      model: this.model,
      messages: [
        {
          role: 'system',
          content: 'You classify restaurant metadata. Return valid JSON only.',
        },
        {
          role: 'user',
          content: [
            'Pick the best matching categories for the store.',
            `Candidate categories: ${options.candidateCategories.join(', ')}`,
            'Return JSON: {"categories":["..."],"confidence":0.0,"reason":"..."}',
            buildStorePrompt(options.store, options.context),
          ].join('\n'),
        },
      ],
    })

    const payload = parseJsonObject<CategoryResponse>(response)
    return {
      categories: payload.categories ?? [],
      confidence: payload.confidence ?? 0,
      reason: payload.reason ?? '',
    }
  }

  async classifyLocationContext(options: {
    context?: string[]
    coordinates?: { lat: number; lng: number }
    store: StoreDTO
  }): Promise<StoreLocationClassification> {
    const coordinateText = options.coordinates
      ? [`lat:${options.coordinates.lat}`, `lng:${options.coordinates.lng}`]
      : []

    const response = await this.client.createChatCompletion({
      model: this.model,
      messages: [
        {
          role: 'system',
          content: 'You classify restaurant locations. Return valid JSON only.',
        },
        {
          role: 'user',
          content: [
            'Analyze the location context for recommendation filters.',
            'Return JSON: {"labels":["station-area","residential","tourist"],"neighborhood":"...","confidence":0.0,"reason":"..."}',
            buildStorePrompt(options.store, [...coordinateText, ...(options.context ?? [])]),
          ].join('\n'),
        },
      ],
    })

    const payload = parseJsonObject<LocationResponse>(response)
    return {
      labels: payload.labels ?? [],
      neighborhood: payload.neighborhood,
      confidence: payload.confidence ?? 0,
      reason: payload.reason ?? '',
    }
  }

  async analyzeStoreAttributes(options: {
    context?: string[]
    reviews?: string[]
    store: StoreDTO
  }): Promise<StoreAttributeAnalysis> {
    const reviewContext = options.reviews?.length ? [`reviews:\n- ${options.reviews.join('\n- ')}`] : []

    const response = await this.client.createChatCompletion({
      model: this.model,
      messages: [
        {
          role: 'system',
          content: 'You analyze restaurant traits for discovery and recommendation. Return valid JSON only.',
        },
        {
          role: 'user',
          content: [
            'Extract store attributes, ambience tags, and visit occasions.',
            'Return JSON: {"attributes":["..."],"ambienceTags":["..."],"visitOccasions":["..."],"confidence":0.0,"summary":"..."}',
            buildStorePrompt(options.store, [...(options.context ?? []), ...reviewContext]),
          ].join('\n'),
        },
      ],
    })

    const payload = parseJsonObject<AttributeResponse>(response)
    return {
      attributes: payload.attributes ?? [],
      ambienceTags: payload.ambienceTags ?? [],
      visitOccasions: payload.visitOccasions ?? [],
      confidence: payload.confidence ?? 0,
      summary: payload.summary ?? '',
    }
  }
}
