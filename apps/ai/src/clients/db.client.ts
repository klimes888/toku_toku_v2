import type { CategoryRecord, CategoryUpdateInput } from '../types/category.types'
import type { RankingSegmentRecord } from '../types/popularity.types'

import ENV from '../config/env'

type PayloadFindResponse<T> = {
  docs: T[]
  hasNextPage?: boolean
  limit?: number
  nextPage?: number | null
  page?: number
  totalDocs?: number
  totalPages?: number
}

function buildHeaders() {
  if (!ENV.PAYLOAD_AI_TOKEN) {
    throw new Error('PAYLOAD_AI_TOKEN is required for Payload API access')
  }

  return {
    'Content-Type': 'application/json',
    Authorization: `users API-Key ${ENV.PAYLOAD_AI_TOKEN}`,
  }
}

function normalizeId(value: unknown): string {
  return String(value ?? '')
}

function normalizeRelation(value: unknown): string | null {
  if (!value) return null
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value)
  }
  if (typeof value === 'object' && 'id' in value && value.id) {
    return String(value.id)
  }
  return null
}

export class PayloadDataClient {
  private readonly baseUrl: string

  constructor(baseUrl = ENV.PAYLOAD_API_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, '')
  }

  async fetchCategories(args: { limit?: number; offset?: number }): Promise<CategoryRecord[]> {
    const limit = Math.max(1, args.limit ?? 100)
    const offset = Math.max(0, args.offset ?? 0)
    const page = Math.floor(offset / limit) + 1
    const query = new URLSearchParams({
      depth: '0',
      limit: String(limit),
      page: String(page),
      sort: 'order',
    })

    const response = await fetch(`${this.baseUrl}/categories?${query.toString()}`, {
      headers: buildHeaders(),
      method: 'GET',
    })

    if (!response.ok) {
      throw new Error(`Failed to fetch categories: ${response.status} ${await response.text()}`)
    }

    const payload = (await response.json()) as PayloadFindResponse<Record<string, unknown>>
    const docs = payload.docs ?? []
    const items = docs.map((doc) => ({
      descript: (doc.descript as CategoryRecord['descript']) ?? {},
      full_path: typeof doc.full_path === 'string' ? doc.full_path : null,
      id: normalizeId(doc.id),
      parent: normalizeRelation(doc.parent),
      slug: String(doc.slug ?? ''),
      title: (doc.title as CategoryRecord['title']) ?? {},
    }))

    return items
  }

  async fetchRankingSegments(): Promise<RankingSegmentRecord[]> {
    const query = new URLSearchParams({
      depth: '0',
      limit: '100',
      pagination: 'false',
      'where[is_active][equals]': 'true',
    })

    const response = await fetch(`${this.baseUrl}/ranking_segments?${query.toString()}`, {
      headers: buildHeaders(),
      method: 'GET',
    })

    if (!response.ok) {
      throw new Error(`Failed to fetch ranking_segments: ${response.status} ${await response.text()}`)
    }

    const payload = (await response.json()) as PayloadFindResponse<Record<string, unknown>>
    return (payload.docs ?? []).map((doc) => ({
      id: normalizeId(doc.id),
      name: typeof doc.name === 'string' ? doc.name : '',
      type: typeof doc.type === 'string' ? doc.type : 'custom',
    }))
  }

  async updateCategory(input: CategoryUpdateInput): Promise<void> {
    const response = await fetch(`${this.baseUrl}/categories/${input.id}`, {
      body: JSON.stringify({
        descript: input.descript,
        title: input.title,
      }),
      headers: buildHeaders(),
      method: 'PATCH',
    })

    if (!response.ok) {
      throw new Error(`Failed to update category ${input.id}: ${response.status} ${await response.text()}`)
    }
  }
}
