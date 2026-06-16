'use server'

import { fetchCMSApi } from '@/lib/fetchApi'
import { buildStoreDetailMenuData } from '@/lib/store-detail-menu-mapper'
import {
  buildStoreReviewModels,
  type StoreReviewModel,
  type StoreReviewsApiResponse,
} from '@/lib/store-detail-reviews-mapper'
import type { AppLocale } from '@/i18n/locales'
import type {
  StoreDetailMenuData,
  StoreDetailMenuSource,
} from '@/lib/store-detail-menu-mapper'
import type { Store } from '@/types/api'

export async function getStoreById(id: string): Promise<Store | null> {
  const trimmedId = id.trim()
  if (!trimmedId) return null

  try {
    const response = await fetchCMSApi(
      `stores/public/${encodeURIComponent(trimmedId)}`,
      {
        method: 'GET',
      },
    )

    if (!response.ok) {
      return null
    }

    return (await response.json()) as Store
  } catch (error) {
    console.error('Error fetching store by id:', error)
    return null
  }
}

export async function getStoreMenuDataById(
  id: string,
  locale: AppLocale,
): Promise<StoreDetailMenuData | null> {
  const trimmedId = id.trim()
  if (!trimmedId) return null

  try {
    const response = await fetchCMSApi(
      `stores/public/${encodeURIComponent(trimmedId)}/menus`,
      {
        method: 'GET',
      },
    )

    if (!response.ok) {
      return null
    }

    const data = (await response.json()) as StoreDetailMenuSource
    return buildStoreDetailMenuData(data, locale)
  } catch (error) {
    console.error('Error fetching store menu data by id:', error)
    return null
  }
}

export async function getStoreReviewsById(
  id: string,
): Promise<StoreReviewModel[] | null> {
  const trimmedId = id.trim()
  if (!trimmedId) return null

  try {
    const response = await fetchCMSApi(
      `stores/public/${encodeURIComponent(trimmedId)}/reviews`,
      {
        method: 'GET',
      },
    )

    if (!response.ok) {
      return null
    }

    const data = (await response.json()) as StoreReviewsApiResponse
    return buildStoreReviewModels(data)
  } catch (error) {
    console.error('Error fetching store reviews by id:', error)
    return null
  }
}
