'use server'

import { fetchCMSApi } from '@/lib/fetchApi'
import { mapStoresToCards } from '@/lib/store-mapper'
import { DUMMY_STORES } from '@/lib/dummy-stores'
import type { StoreCard } from '@/components/organisms/discovery-card-list'
import type { Store, PaginatedResponse } from '@/types/api'

export interface GetStoresResult {
  cards: StoreCard[]
  totalDocs: number
  totalPages: number
  currentPage: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export async function getStores(
  page: number = 1,
  limit: number = 20,
  sort: string = '-createdAt',
): Promise<GetStoresResult> {
  try {
    const response = await fetchCMSApi(
      `stores/public?page=${page}&limit=${limit}&sort=${encodeURIComponent(sort)}`,
      {
        method: 'GET',
      },
    )

    if (!response.ok) {
      console.error('Failed to fetch stores:', response.statusText)
      // Fallback to dummy data
      const totalDocs = DUMMY_STORES.length
      const totalPages = Math.ceil(totalDocs / limit)
      const start = (page - 1) * limit
      const cards = DUMMY_STORES.slice(start, start + limit)
      return {
        cards,
        totalDocs,
        totalPages,
        currentPage: page,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      }
    }

    const data: PaginatedResponse<Store> = await response.json()
    const cards = mapStoresToCards(data.docs || [])

    return {
      cards,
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
    const start = (page - 1) * limit
    const cards = DUMMY_STORES.slice(start, start + limit)
    return {
      cards,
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
    return mapStoresToCards([data])[0] || null
  } catch (error) {
    console.error('Error fetching store:', error)
    return null
  }
}

export async function searchStores(
  query: string,
  page: number = 1,
  limit: number = 20,
  sort: string = '-createdAt',
): Promise<GetStoresResult> {
  try {
    const params = new URLSearchParams({
      search: query,
      page: String(page),
      limit: String(limit),
      sort,
    })

    const response = await fetchCMSApi(`stores/public?${params.toString()}`, {
      method: 'GET',
    })

    if (!response.ok) {
      // Fallback to dummy data with filtering
      const q = query.toLowerCase()
      const filtered = DUMMY_STORES.filter((s) =>
        [s.name.ko, s.name.ja, s.name.en, s.region, s.area, s.tags.join(' ')]
          .join(' ')
          .toLowerCase()
          .includes(q),
      )
      const totalDocs = filtered.length
      const totalPages = Math.ceil(totalDocs / limit)
      const start = (page - 1) * limit
      const cards = filtered.slice(start, start + limit)
      return {
        cards,
        totalDocs,
        totalPages,
        currentPage: page,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      }
    }

    const data: PaginatedResponse<Store> = await response.json()
    const cards = mapStoresToCards(data.docs || [])

    return {
      cards,
      totalDocs: data.totalDocs || 0,
      totalPages: data.totalPages || 0,
      currentPage: data.page || page,
      hasNextPage: data.hasNextPage || false,
      hasPrevPage: data.hasPrevPage || false,
    }
  } catch (error) {
    console.error('Error searching stores:', error)
    // Fallback to dummy data with filtering
    const q = query.toLowerCase()
    const filtered = DUMMY_STORES.filter((s) =>
      [s.name.ko, s.name.ja, s.name.en, s.region, s.area, s.tags.join(' ')]
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
    const totalDocs = filtered.length
    const totalPages = Math.ceil(totalDocs / limit)
    const start = (page - 1) * limit
    const cards = filtered.slice(start, start + limit)
    return {
      cards,
      totalDocs,
      totalPages,
      currentPage: page,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    }
  }
}
