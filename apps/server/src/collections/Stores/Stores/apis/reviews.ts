import type { Endpoint } from 'payload'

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
        : [drink, mood, food, value].reduce((sum, rating) => sum + rating, 0) / 4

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
          message: error instanceof Error ? error.message : 'Failed to create review',
        },
        { status: 500 },
      )
    }
  },
}
