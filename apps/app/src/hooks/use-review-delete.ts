'use client'

import * as React from 'react'

import { deleteStoreReviewAction } from '@/actions/review.actions'
import type { StoreReviewModel } from '@/lib/store-detail-reviews-mapper'

type CacheEntry = {
  docs: StoreReviewModel[]
}

function patchDeletedReviewState(
  reviews: StoreReviewModel[],
  reviewId: string,
) {
  let changed = false
  const next = reviews.map((review) => {
    if (review.id !== reviewId) return review
    changed = true
    return {
      ...review,
      status: 'deleted' as const,
      reason: 'user' as const,
      body: '',
      images: [],
    }
  })
  return changed ? next : reviews
}

function patchCachedDeletedReviewState(
  cache: Map<string, CacheEntry>,
  reviewId: string,
) {
  cache.forEach((value, key) => {
    const nextDocs = patchDeletedReviewState(value.docs, reviewId)
    if (nextDocs === value.docs) return
    cache.set(key, {
      ...value,
      docs: nextDocs,
    })
  })
}

export function useReviewDelete<T extends CacheEntry>(input: {
  storeId: string
  reviews: StoreReviewModel[]
  setReviews: React.Dispatch<React.SetStateAction<StoreReviewModel[]>>
  cache: Map<string, T>
  disabled?: boolean
  onDeleted?: () => void
}) {
  const [deletingReviewId, setDeletingReviewId] = React.useState<string | null>(
    null,
  )

  const deleteReview = React.useCallback(
    async (reviewId: string) => {
      if (input.disabled || deletingReviewId) return

      const current = input.reviews.find((review) => review.id === reviewId)
      if (!current) return

      setDeletingReviewId(reviewId)
      input.setReviews((prev) => patchDeletedReviewState(prev, reviewId))

      try {
        const result = await deleteStoreReviewAction({
          storeId: input.storeId,
          reviewId,
        })

        if (!result.ok) {
          input.setReviews((prev) => {
            if (current.status === 'deleted') return prev
            return prev.map((review) =>
              review.id === reviewId
                ? {
                    ...review,
                    status: current.status,
                    reason: current.reason,
                    body: current.body,
                    images: current.images,
                  }
                : review,
            )
          })
          return
        }

        patchCachedDeletedReviewState(input.cache, reviewId)
        input.onDeleted?.()
      } catch {
        input.setReviews((prev) => {
          if (current.status === 'deleted') return prev
          return prev.map((review) =>
            review.id === reviewId
              ? {
                  ...review,
                  status: current.status,
                  reason: current.reason,
                  body: current.body,
                  images: current.images,
                }
              : review,
          )
        })
      } finally {
        setDeletingReviewId(null)
      }
    },
    [deletingReviewId, input],
  )

  return { deleteReview, deletingReviewId }
}
