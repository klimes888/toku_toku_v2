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
