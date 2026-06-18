import type { CollectionAfterChangeHook } from 'payload'

type ReviewSnapshotContributor = {
  profile_id: string
  write_order: number
  first_reviewed_at: string | null
  review_count: number
}

type ReviewSnapshot = {
  review_count: number
  average_spend: number | null
  ratings: {
    drink: number
    mood: number
    food: number
    value: number
    overall: number
  }
  updated_at: string
  last_reviewed_at: string | null
  contributors: ReviewSnapshotContributor[]
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function getStoreId(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'string' || typeof id === 'number') return id
  }
  return null
}

function getProfileId(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'string' || typeof id === 'number') return id
  }
  return null
}

function getReviewDate(review: Record<string, unknown>): string | null {
  const reviewedAt = review.reviewed_at
  if (typeof reviewedAt === 'string' && reviewedAt.trim()) return reviewedAt
  const createdAt = review.createdAt
  if (typeof createdAt === 'string' && createdAt.trim()) return createdAt
  return null
}

function getSnapshot(reviewRatingSnapshot: unknown): ReviewSnapshot | null {
  if (!reviewRatingSnapshot || typeof reviewRatingSnapshot !== 'object') {
    return null
  }

  const snapshot = reviewRatingSnapshot as Partial<ReviewSnapshot> & {
    contributors?: unknown
  }

  const contributors = Array.isArray(snapshot.contributors)
    ? snapshot.contributors
        .map((item) => {
          if (!item || typeof item !== 'object') return null
          const record = item as Record<string, unknown>
          const profileId = getProfileId(record.profile_id)
          const writeOrder = toNumber(record.write_order)
          const reviewCount = toNumber(record.review_count) ?? 1
          if (profileId == null || writeOrder == null) return null
          return {
            profile_id: String(profileId),
            write_order: Math.max(1, Math.floor(writeOrder)),
            first_reviewed_at:
              typeof record.first_reviewed_at === 'string'
                ? record.first_reviewed_at
                : null,
            review_count: Math.max(1, Math.floor(reviewCount)),
          }
        })
        .filter((item): item is ReviewSnapshotContributor => Boolean(item))
    : []

  return {
    review_count: Number(snapshot.review_count ?? 0),
    average_spend:
      typeof snapshot.average_spend === 'number' ? snapshot.average_spend : null,
    ratings: {
      drink: Number(snapshot.ratings?.drink ?? 0),
      mood: Number(snapshot.ratings?.mood ?? 0),
      food: Number(snapshot.ratings?.food ?? 0),
      value: Number(snapshot.ratings?.value ?? 0),
      overall: Number(snapshot.ratings?.overall ?? 0),
    },
    updated_at:
      typeof snapshot.updated_at === 'string' ? snapshot.updated_at : '',
    last_reviewed_at:
      typeof snapshot.last_reviewed_at === 'string'
        ? snapshot.last_reviewed_at
        : null,
    contributors,
  }
}

function getSnapshotContributorMap(snapshot: ReviewSnapshot | null) {
  const map = new Map<string, ReviewSnapshotContributor>()
  for (const contributor of snapshot?.contributors ?? []) {
    map.set(contributor.profile_id, contributor)
  }
  return map
}

async function loadPublishedReviews(
  req: Parameters<CollectionAfterChangeHook>[0]['req'],
  storeId: string | number,
) {
  const result = await req.payload.find({
    collection: 'reviews',
    depth: 0,
    limit: 1000,
    pagination: false,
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

  return (result.docs ?? []) as unknown as Array<Record<string, unknown>>
}

export async function rebuildStoreReviewSnapshot(
  req: Parameters<CollectionAfterChangeHook>[0]['req'],
  storeId: string | number,
) {
  const reviews = await loadPublishedReviews(req, storeId)
  if (reviews.length === 0) {
    return null
  }

  const sum = {
    drink: 0,
    mood: 0,
    food: 0,
    value: 0,
    overall: 0,
    averageSpend: 0,
    averageSpendCount: 0,
  }
  const contributors = new Map<string, ReviewSnapshotContributor>()
  let latestReviewedAt: string | null = null

  const orderedReviews = [...reviews].sort((left, right) => {
    const leftDate = getReviewDate(left) ?? ''
    const rightDate = getReviewDate(right) ?? ''
    return leftDate.localeCompare(rightDate)
  })

  for (const review of orderedReviews) {
    const profileId = getProfileId(review.profiles)
    if (profileId == null) continue
    const profileKey = String(profileId)
    const reviewedAt = getReviewDate(review)
    const existing = contributors.get(profileKey)
    if (existing) {
      existing.review_count += 1
      if (
        reviewedAt &&
        (!existing.first_reviewed_at || reviewedAt < existing.first_reviewed_at)
      ) {
        existing.first_reviewed_at = reviewedAt
      }
      if (reviewedAt && (!latestReviewedAt || reviewedAt > latestReviewedAt)) {
        latestReviewedAt = reviewedAt
      }
      continue
    }

    const ratings = (review.ratings ?? {}) as Record<string, unknown>
    sum.drink += toNumber(ratings.drink) ?? 0
    sum.mood += toNumber(ratings.mood) ?? 0
    sum.food += toNumber(ratings.food) ?? 0
    sum.value += toNumber(ratings.cost) ?? 0
    sum.overall += toNumber(ratings.overall) ?? 0

    const averageSpend = toNumber(review.average_spend)
    if (averageSpend != null) {
      sum.averageSpend += averageSpend
      sum.averageSpendCount += 1
    }

    if (reviewedAt && (!latestReviewedAt || reviewedAt > latestReviewedAt)) {
      latestReviewedAt = reviewedAt
    }

    contributors.set(profileKey, {
      profile_id: profileKey,
      write_order: contributors.size + 1,
      first_reviewed_at: reviewedAt,
      review_count: 1,
    })
  }

  const contributorsList = [...contributors.values()]
  const count = contributorsList.length
  if (count === 0) return null

  const snapshot: ReviewSnapshot = {
    review_count: count,
    average_spend: sum.averageSpendCount
      ? sum.averageSpend / sum.averageSpendCount
      : null,
    ratings: {
      drink: sum.drink / count,
      mood: sum.mood / count,
      food: sum.food / count,
      value: sum.value / count,
      overall: sum.overall / count,
    },
    updated_at: new Date().toISOString(),
    last_reviewed_at: latestReviewedAt,
    contributors: contributorsList,
  }

  await req.payload.update({
    collection: 'stores',
    id: storeId,
    data: {
      review_rating_snapshot: snapshot,
    },
    overrideAccess: true,
    req,
  })

  return snapshot
}

async function appendStoreReviewSnapshot(
  req: Parameters<CollectionAfterChangeHook>[0]['req'],
  storeId: string | number,
  review: Record<string, unknown>,
) {
  const ratings = (review.ratings ?? {}) as Record<string, unknown>
  const profileId = getProfileId(review.profiles)
  if (profileId == null) return

  const storeResult = await req.payload.findByID({
    collection: 'stores',
    id: storeId,
    depth: 0,
    overrideAccess: true,
    req,
  })

  const snapshot = getSnapshot(
    (storeResult as unknown as Record<string, unknown>).review_rating_snapshot,
  )
  const contributorMap = getSnapshotContributorMap(snapshot)
  const profileKey = String(profileId)
  const drink = toNumber(ratings.drink) ?? 0
  const mood = toNumber(ratings.mood) ?? 0
  const food = toNumber(ratings.food) ?? 0
  const value = toNumber(ratings.cost) ?? 0
  const overall = toNumber(ratings.overall) ?? 0
  const averageSpend = toNumber(review.average_spend)
  const reviewedAt = getReviewDate(review)

  const existing = contributorMap.get(profileKey)
  if (existing) {
    const nextSnapshot: ReviewSnapshot = {
      review_count: snapshot?.review_count ?? contributorMap.size,
      average_spend: snapshot?.average_spend ?? averageSpend ?? null,
      ratings: snapshot?.ratings ?? {
        drink,
        mood,
        food,
        value,
        overall,
      },
      updated_at: new Date().toISOString(),
      last_reviewed_at:
        reviewedAt &&
        (!snapshot?.last_reviewed_at || reviewedAt > snapshot.last_reviewed_at)
          ? reviewedAt
          : snapshot?.last_reviewed_at ?? reviewedAt ?? null,
      contributors: (snapshot?.contributors ?? []).map((contributor) =>
        contributor.profile_id === profileKey
          ? {
              ...contributor,
              review_count: contributor.review_count + 1,
              first_reviewed_at:
                contributor.first_reviewed_at ??
                reviewedAt ??
                null,
            }
          : contributor,
      ),
    }

    await req.payload.update({
      collection: 'stores',
      id: storeId,
      data: {
        review_rating_snapshot: nextSnapshot,
      },
      overrideAccess: true,
      req,
    })

    return
  }

  const nextSnapshot: ReviewSnapshot = {
    review_count: (snapshot?.review_count ?? 0) + 1,
    average_spend:
      snapshot?.average_spend != null && averageSpend != null
        ? (snapshot.average_spend * (snapshot.review_count ?? 0) + averageSpend) /
          ((snapshot.review_count ?? 0) + 1)
        : averageSpend ?? snapshot?.average_spend ?? null,
    ratings: {
      drink:
        ((snapshot?.ratings.drink ?? 0) * (snapshot?.review_count ?? 0) + drink) /
        ((snapshot?.review_count ?? 0) + 1),
      mood:
        ((snapshot?.ratings.mood ?? 0) * (snapshot?.review_count ?? 0) + mood) /
        ((snapshot?.review_count ?? 0) + 1),
      food:
        ((snapshot?.ratings.food ?? 0) * (snapshot?.review_count ?? 0) + food) /
        ((snapshot?.review_count ?? 0) + 1),
      value:
        ((snapshot?.ratings.value ?? 0) * (snapshot?.review_count ?? 0) + value) /
        ((snapshot?.review_count ?? 0) + 1),
      overall:
        ((snapshot?.ratings.overall ?? 0) * (snapshot?.review_count ?? 0) +
          overall) /
        ((snapshot?.review_count ?? 0) + 1),
    },
    updated_at: new Date().toISOString(),
    last_reviewed_at:
      reviewedAt &&
      (!snapshot?.last_reviewed_at || reviewedAt > snapshot.last_reviewed_at)
        ? reviewedAt
        : snapshot?.last_reviewed_at ?? reviewedAt ?? null,
    contributors: [
      ...(snapshot?.contributors ?? []),
      {
        profile_id: profileKey,
        write_order: contributorMap.size + 1,
        first_reviewed_at: reviewedAt,
        review_count: 1,
      },
    ],
  }

  await req.payload.update({
    collection: 'stores',
    id: storeId,
    data: {
      review_rating_snapshot: nextSnapshot,
    },
    overrideAccess: true,
    req,
  })
}

export const updateStoreReviewSnapshotOnChange: CollectionAfterChangeHook = async ({
  doc,
  operation,
  req,
}) => {
  if (operation !== 'create') {
    return doc
  }

  const review = doc as Record<string, unknown>
  const storeId = getStoreId(review.stores)
  if (storeId == null) return doc

  const storeResult = await req.payload.findByID({
    collection: 'stores',
    id: storeId,
    depth: 0,
    overrideAccess: true,
    req,
  })

  const snapshot = getSnapshot(
    (storeResult as unknown as Record<string, unknown>).review_rating_snapshot,
  )

  if (!snapshot || snapshot.contributors.length === 0) {
    await rebuildStoreReviewSnapshot(req, storeId)
    return doc
  }

  await appendStoreReviewSnapshot(req, storeId, review)
  return doc
}
