import { extname } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { Endpoint } from 'payload'

import type { Image, Profile, Review, ReviewLike } from '@/payload-types'
import {
  buildS3ObjectUrl,
  getS3StorageConfig,
  normalizeS3ObjectKey,
} from '@/lib/storage'

function parseStoreId(idRaw: string | undefined): number | null {
  if (!idRaw) return null
  const id = Number(idRaw)
  return Number.isFinite(id) ? id : null
}

function relationId(
  value: number | Review | Profile | ReviewLike | Image | null | undefined,
) {
  if (typeof value === 'number') return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = Number((value as { id?: unknown }).id)
    return Number.isFinite(id) ? id : null
  }
  return null
}

async function getStoreTenantId(
  req: Parameters<Endpoint['handler']>[0],
  storeId: number,
): Promise<string | null> {
  const store = await req.payload.findByID({
    collection: 'stores',
    id: storeId,
    depth: 0,
    overrideAccess: true,
    req,
  })

  if (!store || typeof store !== 'object') return null
  const tenantId = (store as { tenant_id?: unknown }).tenant_id
  return typeof tenantId === 'string' && tenantId.length > 0 ? tenantId : null
}

function getRelationValueId(value: unknown): number | null {
  if (typeof value === 'number') return value
  if (value && typeof value === 'object' && 'id' in value) {
    const maybeId = (value as { id?: unknown }).id
    const id = Number(maybeId)
    return Number.isFinite(id) ? id : null
  }
  return null
}

function readNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function readText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function resolvePublicImageUrl(src?: string | null): string {
  if (!src) return ''
  if (/^(data:|blob:)/.test(src)) return src
  if (src.startsWith('//')) return `https:${src}`

  const storageConfig = getS3StorageConfig()
  const key = normalizeS3ObjectKey(src, storageConfig.bucket)
  const storageUrl = buildS3ObjectUrl(storageConfig, key)
  if (storageUrl) return storageUrl

  const serverBase = process.env.S3_PUBLIC_BASE_URL?.replace(/\/$/, '')
  if (serverBase) {
    return `${serverBase}/${key}`
  }

  return key
}

function pickRelation<T extends object>(
  value: number | T | null | undefined,
): T | null {
  return isRecord(value) ? value : null
}

function resolveImage(image: Image | null | undefined, fallback: string) {
  if (!image) return ''
  return resolvePublicImageUrl(
    image.url ||
      image.thumbnailURL ||
      image.sizes?.xlarge?.url ||
      image.sizes?.large?.url ||
      image.sizes?.small?.url ||
      image.sizes?.thumbnail?.url ||
      fallback,
  )
}

function mapReviewDoc(
  review: Review,
  options?: {
    likedReviewIds?: Set<string>
    fallbackNickname?: string
  },
) {
  const profile = pickRelation<Profile>(review.profiles)
  const nickname =
    typeof profile?.nickname === 'string' && profile.nickname.trim()
      ? profile.nickname.trim()
      : options?.fallbackNickname || '익명'
  const avatar = resolveImage(
    pickRelation<Image>(profile?.thumbnail ?? null),
    '',
  )
  const images = (review.images ?? [])
    .map((image) => pickRelation<Image>(image))
    .filter((image): image is Image => Boolean(image))
    .map((image) => ({
      id: String(image.id),
      src: resolveImage(image, ''),
      alt:
        (typeof image.caption === 'string' ? image.caption.trim() : '') ||
        nickname,
    }))
    .filter((image) => Boolean(image.src))
  return {
    id: String(review.id),
    profile: {
      id: String(profile?.id ?? review.id),
      nickname,
      avatar_url: avatar || null,
    },
    ratings: {
      drink: review.ratings?.drink ?? 0,
      mood: review.ratings?.mood ?? 0,
      food: review.ratings?.food ?? 0,
      value: review.ratings?.cost ?? 0,
      overall: review.ratings?.overall ?? 0,
    },
    body: readText(review.body),
    average_spend: review.average_spend ?? null,
    images,
    like_count: review.like_count ?? 0,
    liked_by_me: options?.likedReviewIds?.has(String(review.id)) ?? false,
    createdAt: review.reviewed_at || review.createdAt,
    updatedAt: review.updatedAt || null,
  }
}

export const publicStoreReviewsEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public/:id/reviews',
  method: 'get',
  handler: async (req) => {
    const storeId = parseStoreId(String(req.routeParams?.id))
    if (storeId === null) {
      return Response.json(
        { message: 'Missing or invalid id' },
        { status: 400 },
      )
    }

    try {
      await req.payload.findByID({
        collection: 'stores',
        id: storeId,
        depth: 0,
        overrideAccess: true,
        req,
      })

      const reviewsResult = await req.payload.find({
        collection: 'reviews',
        depth: 2,
        limit: 1000,
        pagination: false,
        sort: '-createdAt',
        overrideAccess: true,
        req,
        where: {
          stores: {
            equals: storeId,
          },
          status: {
            equals: 'published',
          },
        },
      })

      let likedReviewIds: number[] = []

      if (req.user?.id != null) {
        const profileResult = await req.payload.find({
          collection: 'profiles',
          depth: 0,
          limit: 1,
          pagination: false,
          overrideAccess: true,
          req,
          where: {
            user: {
              equals: req.user.id,
            },
          },
        })

        const profileId = relationId(profileResult.docs?.[0] as Profile | null)
        if (profileId !== null) {
          const likesResult = await req.payload.find({
            collection: 'review-likes',
            depth: 0,
            limit: 1000,
            pagination: false,
            overrideAccess: true,
            req,
            where: {
              profile: {
                equals: profileId,
              },
            },
          })

          likedReviewIds = (likesResult.docs ?? [])
            .map((like) => relationId((like as ReviewLike).reviews))
            .filter((id): id is number => id !== null)
        }
      }

      return Response.json(
        {
          docs: (reviewsResult.docs ?? []).map((review) =>
            mapReviewDoc(review as Review, {
              likedReviewIds: new Set(likedReviewIds.map(String)),
            }),
          ),
          likedReviewIds,
        },
        { status: 200 },
      )
    } catch (error) {
      return Response.json(
        {
          message: error instanceof Error ? error.message : 'Not found',
        },
        { status: 404 },
      )
    }
  },
}

type CreateReviewBody = {
  drink?: number
  mood?: number
  food?: number
  value?: number
  overall?: number
  body?: string
  average_spend?: number | null
}

export const publicStoreCreateReviewEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public/:id/reviews',
  method: 'post',
  handler: async (req) => {
    const storeId = parseStoreId(String(req.routeParams?.id))
    if (storeId === null) {
      return Response.json(
        { message: 'Missing or invalid id' },
        { status: 400 },
      )
    }

    if (req.user?.id == null) {
      return Response.json({ message: '로그인이 필요합니다.' }, { status: 401 })
    }

    const profileResult = await req.payload.find({
      collection: 'profiles',
      depth: 0,
      limit: 1,
      pagination: false,
      overrideAccess: true,
      req,
      where: {
        user: {
          equals: req.user.id,
        },
      },
    })

    const profileId = relationId(profileResult.docs?.[0] as Profile | null)
    if (profileId === null) {
      return Response.json(
        { message: '리뷰를 작성할 프로필을 찾지 못했습니다.' },
        { status: 404 },
      )
    }

    const body =
      typeof req.json === 'function'
        ? ((await req.json().catch(() => null)) as CreateReviewBody | null)
        : null
    const reviewText = readText(body?.body)
    if (!reviewText) {
      return Response.json(
        { message: '리뷰 내용을 입력해주세요.' },
        { status: 400 },
      )
    }

    const drink = readNumber(body?.drink) ?? 0
    const mood = readNumber(body?.mood) ?? 0
    const food = readNumber(body?.food) ?? 0
    const value = readNumber(body?.value) ?? 0
    const overall = readNumber(body?.overall) ?? 0

    if (drink <= 0 && mood <= 0 && food <= 0 && value <= 0 && overall <= 0) {
      return Response.json(
        { message: '평점을 하나 이상 입력해주세요.' },
        { status: 400 },
      )
    }

    const overallValue =
      overall > 0
        ? overall
        : [drink, mood, food, value].reduce((sum, rating) => sum + rating, 0) /
          4

    try {
      const review = await req.payload.create({
        collection: 'reviews',
        depth: 2,
        overrideAccess: true,
        req,
        data: {
          stores: storeId,
          profiles: profileId,
          ratings: {
            drink,
            mood,
            food,
            cost: value,
            overall: overallValue,
          },
          body: reviewText,
          average_spend: readNumber(body?.average_spend),
          reviewed_at: new Date().toISOString(),
          like_count: 0,
          status: 'published',
        },
      })

      return Response.json(review as Review, { status: 201 })
    } catch (error) {
      return Response.json(
        {
          message:
            error instanceof Error ? error.message : 'Failed to create review',
        },
        { status: 500 },
      )
    }
  },
}

export const publicStoreCreateReviewImageCompleteEndpoint: Omit<
  Endpoint,
  'root'
> = {
  path: '/public/:id/reviews/images',
  method: 'post',
  handler: async (req) => {
    const storeId = parseStoreId(String(req.routeParams?.id))
    if (storeId === null) {
      return Response.json(
        { message: 'Missing or invalid id' },
        { status: 400 },
      )
    }

    if (req.user?.id == null) {
      return Response.json({ message: '로그인이 필요합니다.' }, { status: 401 })
    }

    const profileResult = await req.payload.find({
      collection: 'profiles',
      depth: 0,
      limit: 1,
      pagination: false,
      overrideAccess: true,
      req,
      where: {
        user: {
          equals: req.user.id,
        },
      },
    })

    const profileId = relationId(profileResult.docs?.[0] as Profile | null)
    if (profileId === null) {
      return Response.json(
        { message: '리뷰를 작성할 프로필을 찾지 못했습니다.' },
        { status: 404 },
      )
    }

    const formData =
      typeof (req as { formData?: () => Promise<FormData> }).formData ===
      'function'
        ? await (req as { formData: () => Promise<FormData> })
            .formData()
            .catch(() => null)
        : null

    const reviewId = readNumber(formData?.get('reviewId'))
    const order = readNumber(formData?.get('order')) ?? 0
    const rawFile = formData?.get('file')
    const file =
      typeof File !== 'undefined' && rawFile instanceof File ? rawFile : null

    if (reviewId === null || file === null) {
      return Response.json(
        { message: '이미지 업로드 정보가 올바르지 않습니다.' },
        { status: 400 },
      )
    }

    const tenantId = await getStoreTenantId(req, storeId)
    if (!tenantId) {
      return Response.json(
        { message: '테넌트 정보를 찾지 못했습니다.' },
        { status: 400 },
      )
    }

    const originalUser = req.user
    if (originalUser && typeof originalUser === 'object') {
      ;(req as { user?: unknown }).user = {
        ...(originalUser as unknown as Record<string, unknown>),
        tenant_id: tenantId,
      }
    }

    try {
      const originalFilename = file.name
      const extension = extname(originalFilename).trim()
      const storageFilename = `${randomUUID()}${extension || ''}`
      const uploadFile = {
        name: storageFilename,
        mimetype: file.type || 'application/octet-stream',
        data: Buffer.from(await file.arrayBuffer()),
        size: file.size,
      }

      const image = await req.payload.create({
        collection: 'images',
        depth: 0,
        overrideAccess: true,
        req,
        data: {
          tenant_id: tenantId,
          target: { relationTo: 'reviews', value: reviewId },
          type: 'review',
          order,
          source_type: 'user',
          status: 'public',
        },
        file: uploadFile,
      })

      const review = await req.payload.findByID({
        collection: 'reviews',
        id: reviewId,
        depth: 0,
        overrideAccess: true,
        req,
      })

      const existingImages = Array.isArray(
        (review as { images?: unknown }).images,
      )
        ? ((review as { images?: unknown[] }).images ?? [])
            .map(getRelationValueId)
            .filter((id): id is number => id !== null)
        : []

      const imageId = relationId(image as Image | null)
      if (imageId === null) {
        return Response.json(
          { message: '이미지 생성 결과를 확인하지 못했습니다.' },
          { status: 500 },
        )
      }

      const responseImage =
        typeof image === 'object' && image !== null
          ? {
              ...image,
              filename: originalFilename,
            }
          : image

      const nextImageIds = [...new Set([...existingImages, imageId])]
      await req.payload.update({
        collection: 'reviews',
        id: reviewId,
        depth: 0,
        overrideAccess: true,
        req,
        data: {
          images: nextImageIds,
        },
      })

      return Response.json(responseImage, { status: 201 })
    } catch (error) {
      return Response.json(
        {
          message:
            error instanceof Error
              ? error.message
              : 'Failed to create review image',
        },
        { status: 500 },
      )
    } finally {
      ;(req as { user?: unknown }).user = originalUser
    }
  },
}
