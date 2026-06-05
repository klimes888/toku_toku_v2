'use server'

import { fetchCMSApi } from '@/lib/fetchApi'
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
