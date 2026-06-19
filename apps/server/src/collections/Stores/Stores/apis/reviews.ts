import { extname } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { Endpoint } from 'payload'
import { sql } from '@payloadcms/db-postgres/drizzle'

import type { Image, Profile, Review, ReviewLike } from '@/payload-types'
import {
  images_rels as imagesRelsTable,
  reviews as reviewsTable,
} from '@/payload-generated-schema'
import {
  buildS3ObjectUrl,
  getS3StorageConfig,
  normalizeS3ObjectKey,
} from '@/lib/storage'
import { rebuildStoreReviewSnapshot } from '../../Reviews/hooks/updateStoreReviewSnapshot'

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

async function getProfileIdForRequest(
  req: Parameters<Endpoint['handler']>[0],
): Promise<number | null> {
  if (req.user?.id == null) return null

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

  return relationId(profileResult.docs?.[0] as Profile | null)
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

function isVisibleImage(image: Image | null | undefined) {
  return image?.status !== 'hidden'
}

function mapReviewDoc(
  review: Review,
  options?: {
    likedReviewIds?: Set<string>
    fallbackNickname?: string
    currentProfileId?: number | null
  },
) {
  const profile = pickRelation<Profile>(review.profiles)
  const nickname =
    typeof profile?.nickname === 'string' && profile.nickname.trim()
      ? profile.nickname.trim()
      : options?.fallbackNickname || '익명'
  const statusRaw = readText((review as { status?: unknown }).status)
  const isDeleted = statusRaw === 'deleted'
  const avatar = resolveImage(
    pickRelation<Image>(profile?.thumbnail ?? null),
    '',
  )
  const images = isDeleted
    ? []
    : (review.images ?? [])
        .map((image) => pickRelation<Image>(image))
        .filter(
          (image): image is Image => Boolean(image) && isVisibleImage(image),
        )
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
    status: isDeleted ? 'deleted' : 'published',
    reason: readText((review as { reason?: unknown }).reason) || 'none',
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
    body: isDeleted ? '' : readText(review.body),
    average_spend: review.average_spend ?? null,
    images,
    like_count: review.like_count ?? 0,
    liked_by_me: options?.likedReviewIds?.has(String(review.id)) ?? false,
    createdAt: review.reviewed_at || review.createdAt,
    updatedAt: review.updatedAt || null,
  }
}

type ReviewSortKey = 'latest' | 'likes' | 'rating_desc' | 'rating_asc'

type ReviewSummary = {
  count: number
  spendAvg: number | null
  ratings: {
    drink: number
    mood: number
    food: number
    value: number
    overall: number
  }
}

function readSort(value: string | null): ReviewSortKey {
  const raw = value?.trim() || 'latest'
  if (raw === 'likes' || raw === 'rating_desc' || raw === 'rating_asc') {
    return raw
  }
  return 'latest'
}

function readPage(value: string | null): number {
  const next = Number.parseInt(value || '1', 10)
  return Number.isFinite(next) && next > 0 ? next : 1
}

function readLimit(value: string | null): number {
  const next = Number.parseInt(value || '20', 10)
  return Number.isFinite(next) && next > 0 ? Math.min(next, 50) : 20
}

function readBool(value: string | null): boolean {
  return value === 'true' || value === '1'
}

function buildOrderSql(sort: ReviewSortKey) {
  switch (sort) {
    case 'likes':
      return sql`${reviewsTable.like_count} desc, ${reviewsTable.createdAt} desc`
    case 'rating_desc':
      return sql`${reviewsTable.ratings_overall} desc, ${reviewsTable.createdAt} desc`
    case 'rating_asc':
      return sql`${reviewsTable.ratings_overall} asc, ${reviewsTable.createdAt} desc`
    case 'latest':
    default:
      return sql`${reviewsTable.createdAt} desc`
  }
}

function buildPhotosOnlySql(photosOnly: boolean) {
  return photosOnly
    ? sql`
        ${reviewsTable.status} = 'published'
        and exists (
        select 1
        from ${imagesRelsTable} ir
        where ir.reviews_id = ${reviewsTable.id}
      )`
    : sql`true`
}

function buildReviewWhereSql(args: { photosOnly: boolean; storeId: number }) {
  return sql`
    ${reviewsTable.stores} = ${args.storeId}
    and ${buildPhotosOnlySql(args.photosOnly)}
  `
}

function buildReviewSummaryWhereSql(args: { storeId: number }) {
  return sql`
    ${reviewsTable.stores} = ${args.storeId}
    and ${reviewsTable.status} = 'published'
  `
}

function toNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const next = Number(value)
    if (Number.isFinite(next)) return next
  }
  return 0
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

      const url = new URL(req?.url || '')
      const page = readPage(url.searchParams.get('page'))
      const limit = readLimit(url.searchParams.get('limit'))
      const sort = readSort(url.searchParams.get('sort'))
      const photosOnly = readBool(url.searchParams.get('photosOnly'))

      const db = req.payload.db?.drizzle
      if (!db) {
        return Response.json(
          {
            message:
              'Database adapter is not ready (missing drizzle instance).',
          },
          { status: 500 },
        )
      }

      const whereSql = buildReviewWhereSql({ photosOnly, storeId })
      const orderSql = buildOrderSql(sort)
      const offset = (page - 1) * limit

      const countRows = await db.execute(
        sql`select count(*)::int as count
            from ${reviewsTable}
            where ${whereSql}`,
      )
      const totalDocs = Number(countRows?.rows?.[0]?.count ?? 0)
      const totalPages = Math.max(1, Math.ceil(totalDocs / limit))

      const summaryRows = await db.execute(
        sql`select
              count(*)::int as count,
              coalesce(avg(${reviewsTable.ratings_drink}), 0)::float8 as drink,
              coalesce(avg(${reviewsTable.ratings_mood}), 0)::float8 as mood,
              coalesce(avg(${reviewsTable.ratings_food}), 0)::float8 as food,
              coalesce(avg(${reviewsTable.ratings_cost}), 0)::float8 as value,
              coalesce(avg(${reviewsTable.ratings_overall}), 0)::float8 as overall,
              avg(${reviewsTable.average_spend})::float8 as spend
            from ${reviewsTable}
            where ${buildReviewSummaryWhereSql({ storeId })}`,
      )
      const summaryRow = summaryRows?.rows?.[0] ?? {}
      const summary: ReviewSummary = {
        count: Number(summaryRow.count ?? 0),
        spendAvg:
          summaryRow.spend == null ? null : Number(summaryRow.spend ?? 0),
        ratings: {
          drink: toNumber(summaryRow.drink),
          mood: toNumber(summaryRow.mood),
          food: toNumber(summaryRow.food),
          value: toNumber(summaryRow.value),
          overall: toNumber(summaryRow.overall),
        },
      }

      const idRows = await db.execute(
        sql`select ${reviewsTable.id} as id
            from ${reviewsTable}
            where ${whereSql}
            order by ${orderSql}
            limit ${limit}
            offset ${offset}`,
      )
      const ids = (idRows?.rows ?? [])
        .map((row: any) => row?.id)
        .filter(
          (value: any) =>
            typeof value === 'number' || typeof value === 'string',
        )

      let likedReviewIds: number[] = []
      let currentProfileId: number | null = null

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
          currentProfileId = profileId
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

      const docsResult =
        ids.length > 0
          ? await req.payload.find({
              collection: 'reviews',
              depth: 2,
              limit: ids.length,
              pagination: false,
              overrideAccess: true,
              req,
              where: {
                id: {
                  in: ids as any,
                },
              },
            })
          : { docs: [] }

      const order = new Map<string, number>()
      ids.forEach((id: any, index: number) => order.set(String(id), index))
      const docs = (docsResult.docs ?? []).slice().sort((a: any, b: any) => {
        return (order.get(String(a.id)) ?? 0) - (order.get(String(b.id)) ?? 0)
      })

      return Response.json(
        {
          docs: docs.map((review) =>
            mapReviewDoc(review as Review, {
              likedReviewIds: new Set(likedReviewIds.map(String)),
              currentProfileId,
            }),
          ),
          totalDocs,
          totalPages,
          page,
          limit,
          pagingCounter: offset + 1,
          hasPrevPage: page > 1,
          hasNextPage: page < totalPages,
          prevPage: page > 1 ? page - 1 : null,
          nextPage: page < totalPages ? page + 1 : null,
          likedReviewIds,
          currentProfileId,
          summary,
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

export const publicStoreToggleReviewLikeEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public/:id/reviews/:reviewId/like',
  method: 'post',
  handler: async (req) => {
    const storeId = parseStoreId(String(req.routeParams?.id))
    const reviewId = parseStoreId(String(req.routeParams?.reviewId))
    if (storeId === null || reviewId === null) {
      return Response.json(
        { message: 'Missing or invalid id' },
        { status: 400 },
      )
    }

    if (req.user?.id == null) {
      return Response.json({ message: '로그인이 필요합니다.' }, { status: 401 })
    }

    const profileId = await getProfileIdForRequest(req)
    if (profileId === null) {
      return Response.json(
        { message: '리뷰를 조작할 프로필을 찾지 못했습니다.' },
        { status: 404 },
      )
    }

    try {
      const review = await req.payload.findByID({
        collection: 'reviews',
        id: reviewId,
        depth: 0,
        overrideAccess: true,
        req,
      })

      const reviewStoreId = getRelationValueId(
        (review as { stores?: unknown }).stores,
      )
      if (reviewStoreId !== storeId) {
        return Response.json(
          { message: '리뷰를 찾지 못했습니다.' },
          { status: 404 },
        )
      }

      const existingLikeResult = await req.payload.find({
        collection: 'review-likes',
        depth: 0,
        limit: 1,
        pagination: false,
        overrideAccess: true,
        req,
        where: {
          and: [
            {
              reviews: {
                equals: reviewId,
              },
            },
            {
              profile: {
                equals: profileId,
              },
            },
          ],
        },
      })

      const existingLike = existingLikeResult.docs?.[0] as
        | ReviewLike
        | undefined
      const likeCount = Math.max(
        0,
        Number((review as { like_count?: unknown }).like_count ?? 0),
      )

      if (existingLike) {
        const likeId = relationId(existingLike)
        if (likeId !== null) {
          await req.payload.delete({
            collection: 'review-likes',
            id: likeId,
            overrideAccess: true,
            req,
          })
        }

        const nextCount = Math.max(0, likeCount - 1)
        await req.payload.update({
          collection: 'reviews',
          id: reviewId,
          depth: 0,
          overrideAccess: true,
          req,
          data: {
            like_count: nextCount,
          },
        })

        return Response.json(
          {
            reviewId,
            liked: false,
            like_count: nextCount,
          },
          { status: 200 },
        )
      }

      await req.payload.create({
        collection: 'review-likes',
        depth: 0,
        overrideAccess: true,
        req,
        data: {
          reviews: reviewId,
          profile: profileId,
        },
      })

      const nextCount = likeCount + 1
      await req.payload.update({
        collection: 'reviews',
        id: reviewId,
        depth: 0,
        overrideAccess: true,
        req,
        data: {
          like_count: nextCount,
        },
      })

      return Response.json(
        {
          reviewId,
          liked: true,
          like_count: nextCount,
        },
        { status: 200 },
      )
    } catch (error) {
      return Response.json(
        {
          message:
            error instanceof Error ? error.message : 'Failed to toggle like',
        },
        { status: 500 },
      )
    }
  },
}

export const publicStoreDeleteReviewEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public/:id/reviews/:reviewId',
  method: 'patch',
  handler: async (req) => {
    const storeId = parseStoreId(String(req.routeParams?.id))
    const reviewId = parseStoreId(String(req.routeParams?.reviewId))
    if (storeId === null || reviewId === null) {
      return Response.json(
        { message: 'Missing or invalid id' },
        { status: 400 },
      )
    }

    if (req.user?.id == null) {
      return Response.json({ message: '로그인이 필요합니다.' }, { status: 401 })
    }

    const profileId = await getProfileIdForRequest(req)
    if (profileId === null) {
      return Response.json(
        { message: '리뷰를 조작할 프로필을 찾지 못했습니다.' },
        { status: 404 },
      )
    }

    try {
      const review = await req.payload.findByID({
        collection: 'reviews',
        id: reviewId,
        depth: 0,
        overrideAccess: true,
        req,
      })

      const reviewStoreId = getRelationValueId(
        (review as { stores?: unknown }).stores,
      )
      const reviewProfileId = getRelationValueId(
        (review as { profiles?: unknown }).profiles,
      )
      if (reviewStoreId !== storeId || reviewProfileId !== profileId) {
        return Response.json(
          { message: '리뷰를 찾지 못했습니다.' },
          { status: 404 },
        )
      }

      const currentStatus = String(
        (review as { status?: unknown }).status ?? '',
      )
      if (currentStatus === 'deleted') {
        return Response.json({ reviewId, status: 'deleted' }, { status: 200 })
      }

      const imageIds = Array.isArray((review as { images?: unknown }).images)
        ? ((review as { images?: unknown[] }).images ?? [])
            .map(getRelationValueId)
            .filter((id): id is number => id !== null)
        : []

      for (const imageId of imageIds) {
        await req.payload.update({
          collection: 'images',
          id: imageId,
          depth: 0,
          overrideAccess: true,
          req,
          data: {
            status: 'hidden',
          },
        })
      }

      await req.payload.update({
        collection: 'reviews',
        id: reviewId,
        depth: 0,
        overrideAccess: true,
        req,
        data: {
          status: 'deleted',
          reason: 'user',
        },
      })

      await rebuildStoreReviewSnapshot(req, storeId)

      return Response.json(
        {
          reviewId,
          status: 'deleted',
          reason: 'user',
        },
        { status: 200 },
      )
    } catch (error) {
      return Response.json(
        {
          message:
            error instanceof Error ? error.message : 'Failed to delete review',
        },
        { status: 500 },
      )
    }
  },
}
