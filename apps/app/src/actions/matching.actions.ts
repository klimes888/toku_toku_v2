'use server'

import { fetchCMSApi } from '@/lib/fetchApi'
import type { FeatureUser } from '@/types/api'

type MeResult = {
  id?: string | number
}

async function safeReadJSON(res: Response): Promise<any | null> {
  const ct = res.headers.get('content-type') || ''
  if (!ct.includes('application/json')) return null
  try {
    return await res.json()
  } catch {
    return null
  }
}

async function getCurrentUserId(): Promise<string | number | null> {
  const response = await fetchCMSApi('/users/me', {
    method: 'GET',
    cache: 'no-store',
  })

  if (!response.ok) return null

  const body = (await safeReadJSON(response)) as { user?: MeResult } | null
  const id = body?.user?.id
  return typeof id === 'string' || typeof id === 'number' ? id : null
}

async function getProfileIdForUserId(userId: string | number) {
  const params = new URLSearchParams()
  params.set('where[user][equals]', String(userId))
  params.set('limit', '1')
  params.set('depth', '0')
  params.set('pagination', 'false')

  const response = await fetchCMSApi(`/profiles?${params.toString()}`, {
    method: 'GET',
    cache: 'no-store',
  })

  if (!response.ok) return null

  const body = (await safeReadJSON(response)) as
    | { docs?: Array<{ id?: string | number }> }
    | null
  const profileId = body?.docs?.[0]?.id
  return typeof profileId === 'string' || typeof profileId === 'number'
    ? profileId
    : null
}

export async function getCurrentFeatureUserAction(): Promise<FeatureUser | null> {
  const userId = await getCurrentUserId()
  if (userId == null) return null

  const profileId = await getProfileIdForUserId(userId)
  if (profileId == null) return null

  const params = new URLSearchParams()
  params.set('where[profile][equals]', String(profileId))
  params.set('limit', '1')
  params.set('sort', '-updatedAt')
  params.set('depth', '0')
  params.set('pagination', 'false')

  const response = await fetchCMSApi(`/feature_users?${params.toString()}`, {
    method: 'GET',
    cache: 'no-store',
  })

  if (!response.ok) return null

  const body = (await safeReadJSON(response)) as
    | { docs?: FeatureUser[] }
    | null
  return body?.docs?.[0] ?? null
}
