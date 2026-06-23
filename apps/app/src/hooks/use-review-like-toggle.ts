'use client'

import * as React from 'react'

import { toggleStoreReviewLikeAction } from '@/actions/review.actions'
import type { StoreReviewModel } from '@/lib/store-detail-reviews-mapper'

type CacheEntry = {
  docs: StoreReviewModel[]
}

function patchReviewLikeState(
  reviews: StoreReviewModel[],
  reviewId: string,
  liked: boolean,
  likeCount: number,
) {
  let changed = false
  const next = reviews.map((review) => {
    if (review.id !== reviewId) return review
    changed = true
    return { ...review, liked_by_me: liked, like_count: likeCount }
  })
  return changed ? next : reviews
}

function patchCachedReviewLikeState<T extends CacheEntry>(
  cache: Map<string, T>,
  reviewId: string,
  liked: boolean,
  likeCount: number,
) {
  cache.forEach((value, key) => {
    const nextDocs = patchReviewLikeState(value.docs, reviewId, liked, likeCount)
    if (nextDocs === value.docs) return
    cache.set(key, {
      ...value,
      docs: nextDocs,
    })
  })
}

export function useReviewLikeToggle<T extends CacheEntry>(input: {
  storeId: string
  reviews: StoreReviewModel[]
  setReviews: React.Dispatch<React.SetStateAction<StoreReviewModel[]>>
  cache: Map<string, T>
  disabled?: boolean
}) {
  const [likingReviewId, setLikingReviewId] = React.useState<string | null>(
    null,
  )

  const toggleLike = React.useCallback(
    async (reviewId: string) => {
      if (input.disabled || likingReviewId) return

      const current = input.reviews.find((review) => review.id === reviewId)
      if (!current) return

      const nextLiked = !current.liked_by_me
      const nextCount = Math.max(0, current.like_count + (nextLiked ? 1 : -1))

      setLikingReviewId(reviewId)
      input.setReviews((prev) =>
        patchReviewLikeState(prev, reviewId, nextLiked, nextCount),
      )

      try {
        const result = await toggleStoreReviewLikeAction({
          storeId: input.storeId,
          reviewId,
        })

        if (!result.ok) {
          input.setReviews((prev) =>
            patchReviewLikeState(
              prev,
              reviewId,
              current.liked_by_me,
              current.like_count,
            ),
          )
          return
        }

        input.setReviews((prev) =>
          patchReviewLikeState(prev, reviewId, result.liked, result.like_count),
        )
        patchCachedReviewLikeState(
          input.cache,
          reviewId,
          result.liked,
          result.like_count,
        )
      } catch {
        input.setReviews((prev) =>
          patchReviewLikeState(
            prev,
            reviewId,
            current.liked_by_me,
            current.like_count,
          ),
        )
      } finally {
        setLikingReviewId(null)
      }
    },
    [input, likingReviewId],
  )

  return { toggleLike, likingReviewId }
}
