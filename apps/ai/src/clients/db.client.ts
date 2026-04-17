import type { CategoryRecord, CategoryUpdateInput } from '../types/category.types'

import ENV from '../config/env'

type PayloadFindResponse<T> = {
  docs: T[]
}

function buildHeaders() {
  return {
    'Content-Type': 'application/json',
    ...(ENV.PAYLOAD_API_TOKEN ? { Authorization: `Bearer ${ENV.PAYLOAD_API_TOKEN}` } : {}),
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
    const query = new URLSearchParams({
      depth: '0',
      limit: String(args.limit ?? 100),
      page: '1',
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

    const offset = Math.max(0, args.offset ?? 0)
    return items.slice(offset)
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
