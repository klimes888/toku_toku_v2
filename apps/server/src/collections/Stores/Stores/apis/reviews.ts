import { extname } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { Endpoint } from 'payload'

import { images as imagesTable } from '@/payload-generated-schema'
import { getS3StorageService } from '@/lib/storage'
import type { Profile, Review, ReviewLike } from '@/payload-types'

function parseStoreId(idRaw: string | undefined): number | null {
  if (!idRaw) return null
  const id = Number(idRaw)
  return Number.isFinite(id) ? id : null
}

function relationId(
  value: number | Review | Profile | ReviewLike | null | undefined,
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
          docs: reviewsResult.docs,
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

function readNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function readText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function readFilenameExtension(filename: unknown): string {
  if (typeof filename !== 'string') return ''
  const clean = filename.trim()
  if (!clean) return ''
  const ext = extname(clean)
  return ext && ext.length <= 10 ? ext : ''
}

type ReviewImageSignBody = {
  filename?: string
  contentType?: string
}

type ReviewImageCompleteBody = {
  filename?: string
  key?: string
  reviewId?: number
  contentType?: string | null
  filesize?: number | null
  order?: number | null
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

export const publicStoreCreateReviewImageSignEndpoint: Omit<Endpoint, 'root'> =
  {
    path: '/public/:id/reviews/images/sign',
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
        return Response.json(
          { message: '로그인이 필요합니다.' },
          { status: 401 },
        )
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
          ? ((await req.json().catch(() => null)) as ReviewImageSignBody | null)
          : null

      const contentType = readText(body?.contentType) || 'image/jpeg'
      const extension = readFilenameExtension(body?.filename) || '.jpg'
      const filename = `${randomUUID()}${extension}`
      const key = `stores/reviews/${filename}`
      const storage = getS3StorageService()
      const uploadUrl = await storage.createSignedUploadUrl({
        key,
        contentType,
        expiresIn: 3600,
      })

      return Response.json(
        {
          key,
          filename,
          uploadUrl,
          publicUrl: storage.buildObjectUrl(key) ?? null,
          contentType,
        },
        { status: 200 },
      )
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
    const body =
      typeof req.json === 'function'
        ? ((await req
            .json()
            .catch(() => null)) as ReviewImageCompleteBody | null)
        : null
    const reviewId = readNumber(body?.reviewId)
    const key = readText(body?.key)
    const filename = readText(body?.filename)
    if (!reviewId || !key || !filename) {
      return Response.json(
        { message: '이미지 업로드 정보가 올바르지 않습니다.' },
        { status: 400 },
      )
    }
    try {
      const storage = getS3StorageService()
      const tenantId = await getStoreTenantId(req, storeId)
      if (!tenantId) {
        return Response.json(
          { message: '테넌트 정보를 찾지 못했습니다.' },
          { status: 400 },
        )
      }
      const db = req.payload.db?.drizzle
      if (!db) {
        return Response.json(
          { message: 'DB 연결을 찾을 수 없습니다.' },
          { status: 500 },
        )
      }

      const [imageRow] = await db
        .insert(imagesTable)
        .values({
          tenant_id: tenantId,
          type: 'review',
          order: body?.order ?? 0,
          source_type: 'user',
          status: 'public',
          prefix: 'stores/reviews',
          filename,
          url: storage.buildObjectUrl(key) ?? key,
          mimeType: body?.contentType ?? null,
          filesize: body?.filesize ?? null,
        })
        .returning()
      if (!imageRow?.id) {
        return Response.json(
          { message: '이미지 메타데이터를 저장하지 못했습니다.' },
          { status: 500 },
        )
      }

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

      const nextImageIds = [...new Set([...existingImages, imageRow.id])]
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

      return Response.json(imageRow, { status: 201 })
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
    }
  },
}
