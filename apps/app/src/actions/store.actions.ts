'use server'

import { cookies } from 'next/headers'

import { fetchCMSApi } from '@/lib/fetchApi'
import { buildStoreDetailMenuData } from '@/lib/store-detail-menu-mapper'
import {
  buildStoreReviewModel,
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
import type { Image, Profile, Review } from '@/payload-types'

export type CreateStoreReviewActionInput = {
  storeId: string
  drink: number
  mood: number
  food: number
  value: number
  overall: number
  body: string
  averageSpend?: number | null
  images?: File[]
}

export type CreateStoreReviewActionResult =
  | { ok: true; review: StoreReviewModel }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> }

function firstString(value: FormDataEntryValue | null): string {
  if (typeof value === 'string') return value.trim()
  return ''
}

function parseNumber(value: FormDataEntryValue | null): number | null {
  const text = firstString(value)
  if (!text) return null
  const next = Number(text)
  return Number.isFinite(next) ? next : null
}

function isFile(value: FormDataEntryValue): value is File {
  return typeof File !== 'undefined' && value instanceof File
}

function extractSetCookieHeaders(res: Response): string[] {
  const anyHeaders = res.headers as any
  const getSetCookie = anyHeaders?.getSetCookie
  if (typeof getSetCookie === 'function') return getSetCookie.call(res.headers)
  const single = res.headers.get('set-cookie')
  return single ? [single] : []
}

function parseSetCookie(header: string): {
  name: string
  value: string
  attrs: Record<string, string | true>
} | null {
  const parts = header
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
  const [nameValue, ...attrParts] = parts
  if (!nameValue) return null
  const eq = nameValue.indexOf('=')
  if (eq <= 0) return null
  const name = nameValue.slice(0, eq).trim()
  const value = nameValue.slice(eq + 1)
  const attrs: Record<string, string | true> = {}
  for (const raw of attrParts) {
    const i = raw.indexOf('=')
    if (i === -1) {
      attrs[raw.toLowerCase()] = true
    } else {
      const k = raw.slice(0, i).trim().toLowerCase()
      const v = raw.slice(i + 1).trim()
      attrs[k] = v
    }
  }
  return { name, value, attrs }
}

async function applySetCookiesToResponse(
  setCookieHeaders: string[],
): Promise<void> {
  const store = (await cookies()) as any
  for (const header of setCookieHeaders) {
    const parsed = parseSetCookie(header)
    if (!parsed) continue
    const attrs = parsed.attrs
    const sameSiteRaw = attrs['samesite']
    const sameSite =
      typeof sameSiteRaw === 'string'
        ? sameSiteRaw.toLowerCase() === 'strict'
          ? 'strict'
          : sameSiteRaw.toLowerCase() === 'none'
            ? 'none'
            : 'lax'
        : undefined

    const maxAgeRaw = attrs['max-age']
    const maxAge =
      typeof maxAgeRaw === 'string' && /^\d+$/.test(maxAgeRaw)
        ? Number.parseInt(maxAgeRaw, 10)
        : undefined

    const expiresRaw = attrs['expires']
    const expires =
      typeof expiresRaw === 'string' ? new Date(expiresRaw) : undefined

    store.set(parsed.name, parsed.value, {
      httpOnly: Boolean(attrs['httponly']),
      secure: Boolean(attrs['secure']),
      sameSite,
      path: typeof attrs['path'] === 'string' ? attrs['path'] : '/',
      domain: typeof attrs['domain'] === 'string' ? attrs['domain'] : undefined,
      maxAge,
      expires,
    })
  }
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

function extractPayloadErrorMessage(body: any): string | null {
  const msg = typeof body?.message === 'string' ? body.message : null
  const errors = Array.isArray(body?.errors) ? body.errors : null
  const first = errors?.[0]
  const firstMsg = typeof first?.message === 'string' ? first.message : null
  return firstMsg || msg
}

async function getCurrentUserId(): Promise<string | number | null> {
  const response = await fetchCMSApi('/users/me', {
    method: 'GET',
    cache: 'no-store',
  })

  const setCookieHeaders = extractSetCookieHeaders(response)
  if (setCookieHeaders.length) await applySetCookiesToResponse(setCookieHeaders)

  if (!response.ok) return null
  const body = await safeReadJSON(response)
  const user = body?.user
  const id = user?.id
  if (typeof id === 'string' || typeof id === 'number') return id
  return null
}

async function getProfileForUserId(userId: string | number) {
  const params = new URLSearchParams()
  params.set('where[user][equals]', String(userId))
  params.set('limit', '1')
  params.set('depth', '1')
  params.set('pagination', 'false')

  const response = await fetchCMSApi(`/profiles?${params.toString()}`, {
    method: 'GET',
    cache: 'no-store',
  })

  if (!response.ok) return null
  const body = await safeReadJSON(response)
  const profile = body?.docs?.[0]
  if (!profile || typeof profile !== 'object') return null
  return profile as Profile
}

async function createReviewDoc(input: {
  storeId: string | number
  profileId: string | number
  drink: number
  mood: number
  food: number
  value: number
  overall: number
  body: string
  averageSpend: number | null
}): Promise<Review | null> {
  const payload = {
    stores: input.storeId,
    profiles: input.profileId,
    ratings: {
      drink: input.drink,
      mood: input.mood,
      food: input.food,
      cost: input.value,
      overall: input.overall,
    },
    body: input.body,
    average_spend: input.averageSpend,
    reviewed_at: new Date().toISOString(),
    like_count: 0,
    status: 'published',
  }

  const response = await fetchCMSApi('/reviews?depth=2', {
    method: 'POST',
    body: JSON.stringify(payload),
    cache: 'no-store',
  })

  const setCookieHeaders = extractSetCookieHeaders(response)
  if (setCookieHeaders.length) await applySetCookiesToResponse(setCookieHeaders)

  if (!response.ok) return null
  const body = await safeReadJSON(response)
  if (!body || typeof body !== 'object') return null
  return body as Review
}

async function uploadReviewImage(params: {
  file: File
  reviewId: string | number
  order: number
}): Promise<Image | null> {
  const formData = new FormData()
  formData.append('file', params.file, params.file.name)
  formData.append('target.relationTo', 'reviews')
  formData.append('target.value', String(params.reviewId))
  formData.append('type', 'review')
  formData.append('order', String(params.order))
  formData.append('source_type', 'user')
  formData.append('status', 'public')

  const response = await fetchCMSApi('/images?depth=2', {
    method: 'POST',
    body: formData,
    cache: 'no-store',
  })

  const setCookieHeaders = extractSetCookieHeaders(response)
  if (setCookieHeaders.length) await applySetCookiesToResponse(setCookieHeaders)

  if (!response.ok) return null
  const body = await safeReadJSON(response)
  if (!body || typeof body !== 'object') return null
  return body as Image
}

async function updateReviewImages(params: {
  reviewId: string | number
  imageIds: Array<string | number>
}): Promise<Review | null> {
  const response = await fetchCMSApi(
    `/reviews/${encodeURIComponent(String(params.reviewId))}?depth=2`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        images: params.imageIds,
      }),
      cache: 'no-store',
    },
  )

  const setCookieHeaders = extractSetCookieHeaders(response)
  if (setCookieHeaders.length) await applySetCookiesToResponse(setCookieHeaders)

  if (!response.ok) return null
  const body = await safeReadJSON(response)
  if (!body || typeof body !== 'object') return null
  return body as Review
}

async function getReviewById(reviewId: string | number): Promise<Review | null> {
  const response = await fetchCMSApi(
    `/reviews/${encodeURIComponent(String(reviewId))}?depth=2`,
    {
      method: 'GET',
      cache: 'no-store',
    },
  )

  if (!response.ok) return null
  const body = await safeReadJSON(response)
  if (!body || typeof body !== 'object') return null
  return body as Review
}

async function deleteReview(reviewId: string | number): Promise<void> {
  try {
    await fetchCMSApi(`/reviews/${encodeURIComponent(String(reviewId))}`, {
      method: 'DELETE',
      cache: 'no-store',
    })
  } catch {
    // best effort rollback
  }
}

export async function createStoreReviewAction(
  input: FormData,
): Promise<CreateStoreReviewActionResult> {
  const storeId = firstString(input.get('storeId'))
  const body = firstString(input.get('body'))
  const drink = parseNumber(input.get('drink')) ?? 0
  const mood = parseNumber(input.get('mood')) ?? 0
  const food = parseNumber(input.get('food')) ?? 0
  const value = parseNumber(input.get('value')) ?? 0
  const overallRaw = parseNumber(input.get('overall'))
  const averageSpend = parseNumber(input.get('averageSpend'))
  const files = input.getAll('images').filter(isFile)

  if (!storeId) return { ok: false, error: '매장을 찾을 수 없습니다.' }
  if (!body) return { ok: false, error: '리뷰 내용을 입력해주세요.' }
  if (drink <= 0 && mood <= 0 && food <= 0 && value <= 0 && (overallRaw ?? 0) <= 0) {
    return { ok: false, error: '평점을 하나 이상 입력해주세요.' }
  }

  try {
    const userId = await getCurrentUserId()
    if (userId == null) {
      return { ok: false, error: '로그인이 필요합니다.' }
    }

    const profile = await getProfileForUserId(userId)
    if (!profile?.id) {
      return { ok: false, error: '리뷰를 작성할 프로필을 찾지 못했습니다.' }
    }

    const overall =
      overallRaw && overallRaw > 0
        ? overallRaw
        : [drink, mood, food, value].reduce((sum, rating) => sum + rating, 0) / 4

    const review = await createReviewDoc({
      storeId,
      profileId: profile.id,
      drink,
      mood,
      food,
      value,
      overall,
      body,
      averageSpend,
    })

    if (!review?.id) {
      return { ok: false, error: '리뷰를 저장하지 못했습니다.' }
    }

    const uploadedImages: Image[] = []
    for (const [index, file] of files.entries()) {
      const image = await uploadReviewImage({
        file,
        reviewId: review.id,
        order: index,
      })
      if (!image?.id) {
        await deleteReview(review.id)
        return {
          ok: false,
          error: '사진 업로드에 실패했습니다.',
        }
      }
      uploadedImages.push(image)
    }

    const patched = await updateReviewImages({
      reviewId: review.id,
      imageIds: uploadedImages.map((image) => image.id),
    })

    const hydrated = await getReviewById(review.id)
    const reviewForMapping = hydrated ?? patched ?? review
    const model = buildStoreReviewModel(reviewForMapping, {
      fallbackNickname:
        typeof profile.nickname === 'string' && profile.nickname.trim()
          ? profile.nickname.trim()
          : '익명',
    })

    return { ok: true, review: model }
  } catch (error) {
    console.error('Error creating store review:', error)
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : '리뷰를 저장하지 못했습니다.',
    }
  }
}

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
