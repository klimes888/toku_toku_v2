'use server'

import { fetchCMSApi } from '@/lib/fetchApi'
import { mapStoresToCards } from '@/lib/store-mapper'
import { DUMMY_STORES } from '@/lib/dummy-stores'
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

export type StoreDiscoveryFilters = {
  drinkCategory?: string | null
  openState?: OpenState
  priceMax?: number | null
  priceMin?: number | null
  priceCategory?: string | null
  query?: string | null
  specials?: string[]
  storeCategory?: string | null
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

  return params
}

export async function getStores(
  page: number = 1,
  limit: number = 20,
  sort: string = 'latest',
  filters?: StoreDiscoveryFilters,
): Promise<GetStoresResult> {
  try {
    const params = buildStoreDiscoveryParams(page, limit, sort, filters)
    const response = await fetchCMSApi(`stores/public?${params.toString()}`, {
      method: 'GET',
    })

    if (!response.ok) {
      console.error('Failed to fetch stores:', response.statusText)
      // Fallback to dummy data
      const totalDocs = DUMMY_STORES.length
      const totalPages = Math.ceil(totalDocs / limit)
      // NOTE: dummy cards are UI-only; no raw Store docs available.
      return {
        docs: [],
        totalDocs,
        totalPages,
        currentPage: page,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      }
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
    console.error('Error fetching stores:', error)
    // Fallback to dummy data
    const totalDocs = DUMMY_STORES.length
    const totalPages = Math.ceil(totalDocs / limit)
    // NOTE: dummy cards are UI-only; no raw Store docs available.
    return {
      docs: [],
      totalDocs,
      totalPages,
      currentPage: page,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    }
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
