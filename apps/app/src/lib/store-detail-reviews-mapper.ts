import type { Image, Profile, Review } from '@/payload-types'

export type ReviewProfileModel = {
  id: string
  nickname: string
  avatar_url?: string | null
}

export type ReviewRatingsModel = {
  drink: number
  mood: number
  food: number
  value: number
  overall: number
}

export type StoreReviewModel = {
  id: string
  profile: ReviewProfileModel
  ratings: ReviewRatingsModel
  body: string
  average_spend?: number | null
  images: Array<{ id: string; src: string; alt?: string }>
  like_count: number
  liked_by_me: boolean
  createdAt: string
  updatedAt?: string | null
}

export type StoreReviewsApiResponse = {
  docs: Review[]
  likedReviewIds?: Array<number | string>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function cleanText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value)
  return ''
}

function normalizeImageUrl(src?: string | null) {
  if (!src) return ''
  if (/^(https?:|data:|blob:)/.test(src)) return src
  if (src.startsWith('//')) return `https:${src}`

  const base = process.env.NEXT_PUBLIC_SERVER_URL?.replace(/\/$/, '')
  if (base && src.startsWith('/')) return `${base}${src}`
  if (base) return `${base}/${src.replace(/^\/+/, '')}`
  return src
}

function pickRelation<T extends object>(
  value: number | T | null | undefined,
): T | null {
  return isRecord(value) ? value : null
}

function resolveImage(image: Image | null | undefined, fallback: string) {
  if (!image) return ''
  return normalizeImageUrl(
    image.url ||
      image.thumbnailURL ||
      image.sizes?.xlarge?.url ||
      image.sizes?.large?.url ||
      image.sizes?.small?.url ||
      image.sizes?.thumbnail?.url ||
      fallback,
  )
}

function resolveAvatar(profile: Profile | null | undefined) {
  const image = pickRelation<Image>(profile?.thumbnail ?? undefined)
  return resolveImage(image, '')
}

function resolveNickname(profile: Profile | null | undefined, fallback: string) {
  const nickname = cleanText(profile?.nickname)
  return nickname || fallback
}

function mapReviewDoc(
  review: Review,
  options?: {
    likedReviewIds?: Set<string>
    fallbackNickname?: string
  },
): StoreReviewModel {
  const profile = pickRelation<Profile>(review.profiles)
  const profileId = String(profile?.id ?? review.id)
  const nickname = resolveNickname(profile, options?.fallbackNickname || '익명')
  const avatar_url = resolveAvatar(profile)
  const images = (review.images ?? [])
    .map((image) => pickRelation<Image>(image))
    .filter((image): image is Image => Boolean(image))
    .map((image) => ({
      id: String(image.id),
      src: resolveImage(image, ''),
      alt: cleanText(image.caption) || nickname,
    }))
    .filter((image) => Boolean(image.src))

  return {
    id: String(review.id),
    profile: {
      id: profileId,
      nickname,
      avatar_url: avatar_url || null,
    },
    ratings: {
      drink: review.ratings?.drink ?? 0,
      mood: review.ratings?.mood ?? 0,
      food: review.ratings?.food ?? 0,
      value: review.ratings?.cost ?? 0,
      overall: review.ratings?.overall ?? 0,
    },
    body: cleanText(review.body),
    average_spend: review.average_spend ?? null,
    images,
    like_count: review.like_count ?? 0,
    liked_by_me: options?.likedReviewIds?.has(String(review.id)) ?? false,
    createdAt: review.reviewed_at || review.createdAt,
    updatedAt: review.updatedAt || null,
  }
}

export function buildStoreReviewModel(
  review: Review,
  options?: {
    likedReviewIds?: Set<string>
    fallbackNickname?: string
  },
): StoreReviewModel {
  return mapReviewDoc(review, options)
}

export function buildStoreReviewModels(
  response: StoreReviewsApiResponse,
): StoreReviewModel[] {
  const likedReviewIds = new Set(
    (response.likedReviewIds ?? []).map((value) => String(value)),
  )

  return response.docs.map((review) =>
    mapReviewDoc(review, { likedReviewIds }),
  )
}
