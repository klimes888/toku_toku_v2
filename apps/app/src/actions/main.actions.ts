'use server'

import { fetchCMSApi } from '@/lib/fetchApi'
import { mapStoresToCards } from '@/lib/store-mapper'
import type { StoreCard } from '@/components/organisms/discovery-card-list'
import type { Store, PaginatedResponse } from '@/types/api'
import type { OpenState } from '@/components/organisms/discovery-filter-data'

export interface GetStoresResult {
  docs: Store[]
  totalDocs: number
  totalPages: number
  currentPage: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export interface GetDiscoverySectionsResult {
  latest: GetStoresResult
  popular: GetStoresResult
  trending: GetStoresResult
}

export type StoreDiscoveryFilters = {
  drinkCategory?: string | null
  locationCategory?: string | null
  openState?: OpenState
  priceMax?: number | null
  priceMin?: number | null
  priceCategory?: string | null
  query?: string | null
  specials?: string[]
  storeCategory?: string | null
  matchVector?: Record<string, number> | null
}

type StoreDiscoveryFetchErrorLike = Error & {
  details?: string | null
  status?: number
}

function createStoreDiscoveryFetchError(
  message: string,
  status: number,
  details: string | null = null,
): StoreDiscoveryFetchErrorLike {
  const error = new Error(message) as StoreDiscoveryFetchErrorLike
  error.name = 'StoreDiscoveryFetchError'
  error.status = status
  error.details = details
  return error
}

function appendIfPresent(
  params: URLSearchParams,
  key: string,
  value?: string | null,
) {
  const text = value?.trim()
  if (!text) return
  params.set(key, text)
}

function buildStoreDiscoveryParams(
  page: number,
  limit: number,
  sort: string,
  filters?: StoreDiscoveryFilters,
) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    sort,
  })
  appendIfPresent(params, 'search', filters?.query ?? null)
  appendIfPresent(params, 'location', filters?.locationCategory ?? null)
  appendIfPresent(params, 'storeCategory', filters?.storeCategory ?? null)
  appendIfPresent(params, 'drink', filters?.drinkCategory ?? null)
  appendIfPresent(params, 'price', filters?.priceCategory ?? null)
  if (filters?.priceMin != null) {
    params.set('priceMin', String(filters.priceMin))
  }
  if (filters?.priceMax != null) {
    params.set('priceMax', String(filters.priceMax))
  }
  appendIfPresent(params, 'open', filters?.openState ?? null)

  if (filters?.specials?.length) {
    params.set('special', filters.specials.join(','))
  }

  if (sort === 'match' && filters?.matchVector) {
    params.set('matchVector', JSON.stringify(filters.matchVector))
  }

  return params
}

async function readErrorDetails(response: Response): Promise<string | null> {
  try {
    const text = await response.text()
    if (!text) return null

    try {
      const parsed = JSON.parse(text) as { message?: unknown }
      if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        return parsed.message.trim()
      }
    } catch {
      // Ignore JSON parse failures and fall back to raw text.
    }

    return text.trim() || null
  } catch {
    return null
  }
}

export async function getStores(
  page: number = 1,
  limit: number = 20,
  sort: string = 'latest',
  filters?: StoreDiscoveryFilters,
): Promise<GetStoresResult> {
  const params = buildStoreDiscoveryParams(page, limit, sort, filters)

  try {
    const response = await fetchCMSApi(`stores/public?${params.toString()}`, {
      method: 'GET',
    })

    if (!response.ok) {
      const details = await readErrorDetails(response)
      throw createStoreDiscoveryFetchError(
        details || `Failed to fetch stores (${response.status})`,
        response.status,
        details,
      )
    }

    const data: PaginatedResponse<Store> = await response.json()
    return {
      docs: data.docs || [],
      totalDocs: data.totalDocs || 0,
      totalPages: data.totalPages || 0,
      currentPage: data.page || page,
      hasNextPage: data.hasNextPage || false,
      hasPrevPage: data.hasPrevPage || false,
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'StoreDiscoveryFetchError') {
      throw error
    }

    const message =
      error instanceof Error ? error.message : 'Unknown error fetching stores'
    throw createStoreDiscoveryFetchError(message, 0)
  }
}

export async function getStoreById(id: string): Promise<StoreCard | null> {
  try {
    const response = await fetchCMSApi(`stores/public/${id}`, {
      method: 'GET',
    })

    if (!response.ok) {
      return null
    }

    const data: Store = await response.json()
    return mapStoresToCards([data], { locale: 'ko' })[0] || null
  } catch (error) {
    console.error('Error fetching store:', error)
    return null
  }
}

export async function getDiscoverySections(): Promise<GetDiscoverySectionsResult> {
  const [popular, trending, latest] = await Promise.all([
    getStores(1, 6, 'popular'),
    getStores(1, 6, 'trending'),
    getStores(1, 12, 'latest'),
  ])

  return {
    latest,
    popular,
    trending,
  }
}

export async function searchStores(
  query: string,
  page: number = 1,
  limit: number = 20,
  sort: string = 'latest',
  filters?: Omit<StoreDiscoveryFilters, 'query'>,
): Promise<GetStoresResult> {
  return getStores(page, limit, sort, {
    ...filters,
    query,
  })
}
