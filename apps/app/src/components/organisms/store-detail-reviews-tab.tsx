'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  Camera,
  Check,
  Clock,
  Heart,
  Image as ImageIcon,
  MessageSquareText,
  MoreHorizontal,
  SlidersHorizontal,
  Star,
  Wallet,
  X,
} from 'lucide-react'

import { useI18n } from '@/i18n/i18nProvider'
import { useAuthContext } from '@/context/AuthContext'
import type { StoreViewTrackerContentType } from '@/hooks/use-store-view-event-tracker'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import { Textarea } from '@/components/ui/textarea'
import { ReviewTabSkeleton } from '@/components/organisms/skeleton-ui/review-skeleton'
import {
  createStoreReviewAction,
  getStoreReviewsById,
} from '@/actions/review.actions'
import { useReviewLikeToggle } from '@/hooks/use-review-like-toggle'
import { useReviewDelete } from '@/hooks/use-review-delete'
import type { StoreReviewModel } from '@/lib/store-detail-reviews-mapper'

type SortKey = 'latest' | 'likes' | 'rating_desc' | 'rating_asc'

type ReviewRatingSnapshot = {
  contributors: Array<{
    profile_id: string
    write_order: number
    review_count?: number
    first_reviewed_at: string | null
  }>
} | null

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

type ReviewPageResponse = {
  docs: StoreReviewModel[]
  totalDocs: number
  totalPages: number
  page: number
  limit: number
  pagingCounter: number
  hasPrevPage: boolean
  hasNextPage: boolean
  prevPage: number | null
  nextPage: number | null
  summary: ReviewSummary
}

const reviewDataCache = new Map<string, ReviewPageResponse>()

function emptySummary(): ReviewSummary {
  return {
    count: 0,
    spendAvg: null,
    ratings: {
      drink: 0,
      mood: 0,
      food: 0,
      value: 0,
      overall: 0,
    },
  }
}

function getReviewCacheKey(input: {
  storeId: string
  page: number
  limit: number
  sort: SortKey
  photosOnly: boolean
  reloadKey: number
}) {
  return [
    input.storeId,
    input.page,
    input.limit,
    input.sort,
    input.photosOnly ? '1' : '0',
    input.reloadKey,
  ].join(':')
}

async function uploadReviewImageClient(input: {
  storeId: string
  reviewId: string
  file: File
  order: number
}) {
  const base = process.env.NEXT_PUBLIC_SERVER_URL?.replace(/\/$/, '')
  if (!base) {
    throw new Error('서버 주소를 찾을 수 없습니다.')
  }

  const formData = new FormData()
  formData.append('reviewId', input.reviewId)
  formData.append('order', String(input.order))
  formData.append('file', input.file, input.file.name)

  const response = await fetch(
    `${base}/api/stores/public/${encodeURIComponent(input.storeId)}/reviews/images`,
    {
      method: 'POST',
      body: formData,
      credentials: 'include',
    },
  )

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as {
      message?: string
    } | null
    throw new Error(errorBody?.message || '리뷰 사진 업로드에 실패했습니다.')
  }
  const data = (await response.json().catch(() => null)) as {
    doc?: { id?: string | number }
    id?: string | number
  } | null
  const id = data?.doc?.id ?? data?.id
  if (typeof id !== 'string' && typeof id !== 'number') {
    throw new Error('업로드된 이미지 정보를 확인할 수 없습니다.')
  }
  return String(id)
}

function EmptyState({
  message,
  actionLabel,
  onAction,
}: {
  message: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <Card className="bg-card/55">
      <CardContent className="p-5">
        <p className="text-[15px] text-muted-foreground">{message}</p>
        {onAction && actionLabel ? (
          <div className="mt-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 rounded-xl px-2.5 text-xs bg-card/40"
              onClick={onAction}
            >
              {actionLabel}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

function clampRating(n: number) {
  return Math.max(0, Math.min(5, n))
}

function formatDate(dateText: string) {
  try {
    const d = new Date(dateText)
    if (Number.isNaN(d.getTime())) return dateText
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    })
  } catch {
    return dateText
  }
}

function formatYen(amount?: number | null) {
  if (typeof amount !== 'number') return null
  return `¥${amount.toLocaleString()}`
}

function RatingBar({ label, value }: { label: string; value: number }) {
  const v = clampRating(value)
  return (
    <div className="flex items-center gap-3">
      <div className="w-14 shrink-0 text-sm font-semibold text-muted-foreground">
        {label}
      </div>
      <div className="h-2 flex-1 overflow-hidden rounded-full border border-border bg-background/30">
        <div
          className="h-full bg-primary/75"
          style={{ width: `${(v / 5) * 100}%` }}
        />
      </div>
      <div className="w-10 shrink-0 text-right text-sm font-semibold">
        {v.toFixed(1)}
      </div>
    </div>
  )
}

function LikeButton({
  liked,
  count,
  onToggle,
  disabled = false,
}: {
  liked: boolean
  count: number
  onToggle: () => void
  disabled?: boolean
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      aria-pressed={liked}
      onClick={onToggle}
      disabled={disabled}
      className={cn(
        'h-8 rounded-full px-3 text-xs bg-card/35',
        liked && 'border-primary/40 bg-primary/15',
      )}
    >
      <Heart
        className={cn(
          'h-4 w-4',
          liked ? 'text-primary' : 'text-muted-foreground',
        )}
      />
      <span className="ml-1.5 font-semibold">{count}</span>
    </Button>
  )
}

function RatingPicker({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string
  value: number
  onChange: (next: number) => void
  disabled?: boolean
}) {
  const { t: msg } = useI18n()
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border bg-background/25 p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">{label}</p>
        <div className="inline-flex items-center gap-1 text-sm font-semibold">
          <Star className="h-4 w-4 text-primary" />
          {value.toFixed(1)}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Slider
          value={[clampRating(value)]}
          min={0}
          max={5}
          step={0.1}
          disabled={disabled}
          onValueChange={(v) => onChange(v[0] ?? 0)}
          className="flex-1"
          aria-label={msg('store.detail.reviews.ratingAria').replace(
            '{label}',
            label,
          )}
        />
      </div>
    </div>
  )
}

function ReviewCard({
  review,
  writeOrder,
  onToggleLike,
  onDelete,
  disabled = false,
  isToggling = false,
  isDeleting = false,
}: {
  review: StoreReviewModel
  writeOrder?: number | null
  onToggleLike: (id: string) => void
  onDelete: (id: string) => void
  disabled?: boolean
  isToggling?: boolean
  isDeleting?: boolean
}) {
  const { t: msg } = useI18n()
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const isDeleted = review.status === 'deleted'
  const spend = formatYen(review.average_spend)
  const created = formatDate(review.createdAt)
  const updated = review.updatedAt ? formatDate(review.updatedAt) : null
  const updatedDiffers = updated && updated !== created
  return (
    <Card className="bg-card/55">
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          <Avatar className="h-10 w-10 border border-border">
            <AvatarImage
              src={review.profile.avatar_url || ''}
              alt={review.profile.nickname}
            />
            <AvatarFallback className="bg-background/40 text-sm">
              {review.profile.nickname.slice(0, 1).toUpperCase()}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0">
                <p className="truncate text-base font-semibold">
                  {review.profile.nickname}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {created}
                  </span>
                  {updatedDiffers ? (
                    <span>
                      {msg('store.detail.reviews.updatedPrefix')} {updated}
                    </span>
                  ) : null}
                  {spend && !isDeleted ? (
                    <span className="inline-flex items-center gap-1">
                      <Wallet className="h-4 w-4" />
                      {msg('store.detail.reviews.averageSpendValue').replace(
                        '{spend}',
                        spend,
                      )}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isDeleted ? (
                  <Badge variant="outline" className="rounded-full px-2 py-0.5">
                    삭제됨
                  </Badge>
                ) : null}
                {typeof writeOrder === 'number' && !isDeleted ? (
                  <Badge variant="outline" className="rounded-full px-2 py-0.5">
                    {msg('store.detail.reviews.writeOrder').replace(
                      '{order}',
                      String(writeOrder),
                    )}
                  </Badge>
                ) : null}
                {!isDeleted ? (
                  <>
                    <Badge className="bg-primary/18 text-primary">
                      <Star className="mr-1 h-3.5 w-3.5" />
                      {clampRating(review.ratings.overall).toFixed(1)}
                    </Badge>
                    <LikeButton
                      liked={review.liked_by_me}
                      count={review.like_count}
                      onToggle={() => onToggleLike(review.id)}
                      disabled={disabled || isToggling}
                    />
                    {review.owned_by_me ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            className="h-8 w-8 rounded-full bg-card/35"
                            disabled={disabled || isDeleting}
                            aria-label="리뷰 더보기"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40">
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={(event) => {
                              event.preventDefault()
                              setDeleteDialogOpen(true)
                            }}
                          >
                            리뷰 삭제
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>

            {isDeleted ? (
              <div className="mt-3 rounded-2xl border border-dashed border-border bg-background/20 p-4 text-sm text-muted-foreground">
                작성자에 의해 리뷰가 삭제되었습니다.
              </div>
            ) : (
              <>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <RatingBar
                    label={msg('store.detail.reviews.drink')}
                    value={review.ratings.drink}
                  />
                  <RatingBar
                    label={msg('store.detail.reviews.mood')}
                    value={review.ratings.mood}
                  />
                  <RatingBar
                    label={msg('store.detail.reviews.food')}
                    value={review.ratings.food}
                  />
                  <RatingBar
                    label={msg('store.detail.reviews.value')}
                    value={review.ratings.value}
                  />
                </div>

                <Separator className="my-4 opacity-60" />

                <p className="text-[15px] leading-relaxed text-muted-foreground">
                  {review.body}
                </p>

                {review.images.length > 0 ? (
                  <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {review.images.map((img) => (
                      <div
                        key={img.id}
                        className="relative aspect-square overflow-hidden rounded-2xl border border-border bg-background/25"
                      >
                        <img
                          src={img.src}
                          alt={img.alt || ''}
                          className="absolute inset-0 h-full w-full object-cover"
                          loading="lazy"
                        />
                      </div>
                    ))}
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </CardContent>
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>정말로 리뷰를 삭제하시겠습니까?</AlertDialogTitle>
            <AlertDialogDescription>
              삭제하면 본문과 이미지는 숨겨지고 목록에는 삭제 상태만 남습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setDeleteDialogOpen(false)
                onDelete(review.id)
              }}
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

export function StoreDetailReviewsTab({
  storeId,
  initialReviews,
  reviewRatingSnapshot,
  pageSize = 20,
  onTrackContentInteraction,
}: {
  storeId: string
  initialReviews: StoreReviewModel[]
  reviewRatingSnapshot?: ReviewRatingSnapshot
  pageSize?: number
  onTrackContentInteraction?: (
    type: StoreViewTrackerContentType,
    payload?: Record<string, unknown>,
  ) => void
}) {
  const { t: msg } = useI18n()
  const router = useRouter()
  const { status: authStatus } = useAuthContext()
  const canInteract = authStatus === 'authenticated'
  const [sort, setSort] = React.useState<SortKey>('latest')
  const [photosOnly, setPhotosOnly] = React.useState(false)
  const [page, setPage] = React.useState(1)
  const [reloadKey, setReloadKey] = React.useState(0)
  const [status, setStatus] = React.useState<
    'idle' | 'loading' | 'ready' | 'error'
  >(initialReviews.length > 0 ? 'ready' : 'idle')
  const [reviews, setReviews] =
    React.useState<StoreReviewModel[]>(initialReviews)
  const [summary, setSummary] = React.useState<ReviewSummary>(emptySummary())
  const [totalDocs, setTotalDocs] = React.useState(initialReviews.length)
  const [totalPages, setTotalPages] = React.useState(1)
  const [pageMeta, setPageMeta] = React.useState({
    page: 1,
    limit: pageSize,
    hasPrevPage: false,
    hasNextPage: false,
    prevPage: null as number | null,
    nextPage: null as number | null,
  })
  const reviewCountByProfileId = React.useMemo(() => {
    const map = new Map<string, number>()
    for (const contributor of reviewRatingSnapshot?.contributors ?? []) {
      map.set(
        contributor.profile_id,
        contributor.review_count ?? contributor.write_order,
      )
    }
    return map
  }, [reviewRatingSnapshot])

  React.useEffect(() => {
    if (initialReviews.length > 0) {
      setReviews(initialReviews)
      setStatus('ready')
    }
  }, [initialReviews])

  React.useEffect(() => {
    let cancelled = false
    const cacheKey = getReviewCacheKey({
      storeId,
      page,
      limit: pageSize,
      sort,
      photosOnly,
      reloadKey,
    })
    const cached = reviewDataCache.get(cacheKey)

    if (cached) {
      setReviews(cached.docs)
      setSummary(cached.summary)
      setTotalDocs(cached.totalDocs)
      setTotalPages(cached.totalPages)
      setPageMeta({
        page: cached.page,
        limit: cached.limit,
        hasPrevPage: cached.hasPrevPage,
        hasNextPage: cached.hasNextPage,
        prevPage: cached.prevPage,
        nextPage: cached.nextPage,
      })
      setStatus('ready')
      requestAnimationFrame(() => {
        contentRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      })
      return () => {
        cancelled = true
      }
    }

    if (
      page === 1 &&
      sort === 'latest' &&
      !photosOnly &&
      initialReviews.length > 0
    ) {
      setReviews(initialReviews)
      setStatus('ready')
    } else {
      setStatus('loading')
    }

    void getStoreReviewsById(storeId, {
      page,
      limit: pageSize,
      sort,
      photosOnly,
    })
      .then((data) => {
        if (cancelled) return
        if (!data) {
          setReviews([])
          setSummary(emptySummary())
          setTotalDocs(0)
          setTotalPages(1)
          setPageMeta({
            page,
            limit: pageSize,
            hasPrevPage: false,
            hasNextPage: false,
            prevPage: null,
            nextPage: null,
          })
          setStatus(initialReviews.length === 0 ? 'error' : 'ready')
          return
        }
        reviewDataCache.set(cacheKey, data)
        setReviews(data.docs)
        setSummary(data.summary)
        setTotalDocs(data.totalDocs)
        setTotalPages(data.totalPages)
        setPageMeta({
          page: data.page,
          limit: data.limit,
          hasPrevPage: data.hasPrevPage,
          hasNextPage: data.hasNextPage,
          prevPage: data.prevPage,
          nextPage: data.nextPage,
        })
        setStatus('ready')
      })
      .catch(() => {
        if (cancelled) return
        if (initialReviews.length === 0) {
          setStatus('error')
        }
      })

    return () => {
      cancelled = true
    }
  }, [initialReviews, page, pageSize, photosOnly, reloadKey, sort, storeId])

  React.useEffect(() => {
    setPage(1)
  }, [photosOnly, sort])

  const reviewWriteLocked = !canInteract

  const { toggleLike, likingReviewId } = useReviewLikeToggle({
    storeId,
    reviews,
    setReviews,
    cache: reviewDataCache,
    disabled: reviewWriteLocked,
  })

  const { deleteReview, deletingReviewId } = useReviewDelete({
    storeId,
    reviews,
    setReviews,
    cache: reviewDataCache,
    disabled: reviewWriteLocked,
    onDeleted: () => {
      setReloadKey((value) => value + 1)
    },
  })

  // Form (dummy only)
  const [formOpen, setFormOpen] = React.useState(true)
  const [ratingDrink, setRatingDrink] = React.useState(0)
  const [ratingMood, setRatingMood] = React.useState(0)
  const [ratingFood, setRatingFood] = React.useState(0)
  const [ratingValue, setRatingValue] = React.useState(0)
  const [ratingOverall, setRatingOverall] = React.useState(0)
  const [avgSpend, setAvgSpend] = React.useState<string>('')
  const [body, setBody] = React.useState('')
  const [images, setImages] = React.useState<
    Array<{ id: string; file: File; url: string }>
  >([])
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const hasTrackedWriteOpenRef = React.useRef(false)

  React.useEffect(() => {
    return () => {
      for (const img of images) URL.revokeObjectURL(img.url)
    }
    // intentionally only once; we manage revokes on remove/reset
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const canSubmit =
    body.trim().length > 0 &&
    (ratingOverall > 0 ||
      ratingDrink > 0 ||
      ratingMood > 0 ||
      ratingFood > 0 ||
      ratingValue > 0)

  const resetForm = () => {
    setRatingDrink(0)
    setRatingMood(0)
    setRatingFood(0)
    setRatingValue(0)
    setRatingOverall(0)
    setAvgSpend('')
    setBody('')
    setImages((prev) => {
      for (const img of prev) URL.revokeObjectURL(img.url)
      return []
    })
  }

  const submitReview = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canSubmit || isSubmitting || reviewWriteLocked) return

    setIsSubmitting(true)

    const formData = new FormData()
    formData.append('storeId', storeId)
    formData.append('drink', String(ratingDrink))
    formData.append('mood', String(ratingMood))
    formData.append('food', String(ratingFood))
    formData.append('value', String(ratingValue))
    formData.append('overall', String(ratingOverall))
    formData.append('body', body.trim())
    if (avgSpend.trim()) {
      formData.append('averageSpend', avgSpend.trim())
    }

    try {
      const result = await createStoreReviewAction(formData)
      if (!result.ok) {
        toast.error(result.error)
        return
      }

      if (images.length > 0) {
        try {
          const reviewId = String(result.review.id)
          await Promise.all(
            images.map((image, index) =>
              uploadReviewImageClient({
                storeId,
                reviewId,
                file: image.file,
                order: index,
              }),
            ),
          )

          const refreshed = await getStoreReviewsById(storeId, {
            page: 1,
            limit: pageSize,
            sort,
            photosOnly,
          })
          if (refreshed) {
            reviewDataCache.set(
              getReviewCacheKey({
                storeId,
                page: 1,
                limit: pageSize,
                sort,
                photosOnly,
                reloadKey,
              }),
              refreshed,
            )
            setReviews(refreshed.docs)
            setSummary(refreshed.summary)
            setTotalDocs(refreshed.totalDocs)
            setTotalPages(refreshed.totalPages)
            setPageMeta({
              page: refreshed.page,
              limit: refreshed.limit,
              hasPrevPage: refreshed.hasPrevPage,
              hasNextPage: refreshed.hasNextPage,
              prevPage: refreshed.prevPage,
              nextPage: refreshed.nextPage,
            })
          }
        } catch (imageError) {
          console.error('Error uploading review images:', imageError)
          toast.error(
            imageError instanceof Error
              ? imageError.message
              : msg('store.detail.reviews.submitError'),
          )
          return
        }
      }

      setPage(1)
      setReloadKey((value) => value + 1)
      resetForm()
      toast.success(msg('store.detail.reviews.posted'))
      router.refresh()
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : msg('store.detail.reviews.submitError'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (status === 'error') {
    return (
      <EmptyState
        message={msg('store.detail.reviews.error')}
        actionLabel={msg('store.detail.reviews.retry')}
        onAction={() => {
          setReloadKey((value) => value + 1)
        }}
      />
    )
  }

  const isLoading = status === 'loading' || status === 'idle'
  const showInitialSkeleton = isLoading && reviews.length === 0
  const pageTransitionLoading = isLoading && reviews.length > 0

  React.useEffect(() => {
    if (!showInitialSkeleton) return
    requestAnimationFrame(() => {
      contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }, [showInitialSkeleton])

  return (
    <div ref={contentRef} className="flex flex-col gap-4">
      {showInitialSkeleton ? (
        <ReviewTabSkeleton />
      ) : (
        <>
          <Card
            className={cn('bg-card/55', pageTransitionLoading && 'opacity-80')}
          >
            <CardContent className="p-5">
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 text-primary" />
                <h3 className="text-base font-semibold">
                  {msg('store.detail.reviews.summaryTitle')}
                </h3>
                <Badge variant="outline" className="ml-auto">
                  {totalDocs}
                  {msg('store.detail.reviews.resultsSuffix')}
                </Badge>
              </div>

              <div className="mt-3 rounded-2xl border border-border bg-background/25 p-4">
                <p className="text-sm font-semibold">
                  {msg('store.detail.reviews.verdictTitle')}
                </p>
                <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
                  {summary.count === 0
                    ? msg('store.detail.reviews.emptySummary')
                    : summary.ratings.overall >= 4.6
                      ? msg('store.detail.reviews.verdictExcellent')
                      : summary.ratings.overall >= 4.2
                        ? msg('store.detail.reviews.verdictStable')
                        : summary.ratings.overall >= 3.8
                          ? msg('store.detail.reviews.verdictMixed')
                          : msg('store.detail.reviews.verdictLow')}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-end gap-8">
                <div className="h-full">
                  <p className="text-sm text-muted-foreground">
                    {msg('store.detail.reviews.averageTitle')}
                  </p>
                  <p className="mt-1 text-2xl font-semibold tracking-tight">
                    {clampRating(summary.ratings.overall).toFixed(1)}
                    <span className="ml-1 text-sm text-muted-foreground">
                      / 5
                    </span>
                  </p>
                </div>
                <div className="min-h-full flex flex-col justify-between ">
                  <p className="text-sm text-muted-foreground">
                    {msg('store.detail.reviews.averageSpend')}
                  </p>
                  <p className="mt-1 text-base font-semibold">
                    {summary.spendAvg
                      ? `¥${Math.round(summary.spendAvg).toLocaleString()}`
                      : '-'}
                  </p>
                </div>
              </div>

              <Separator className="my-4 opacity-60" />

              <div className="grid gap-3 md:grid-cols-[300px_1fr] md:items-start">
                <div className="grid gap-2">
                  <RatingBar
                    label={msg('store.detail.reviews.drink')}
                    value={summary.ratings.drink}
                  />
                  <RatingBar
                    label={msg('store.detail.reviews.mood')}
                    value={summary.ratings.mood}
                  />
                  <RatingBar
                    label={msg('store.detail.reviews.food')}
                    value={summary.ratings.food}
                  />
                  <RatingBar
                    label={msg('store.detail.reviews.value')}
                    value={summary.ratings.value}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <form onSubmit={submitReview}>
            <Card
              className={cn(
                'bg-card/55',
                pageTransitionLoading && 'opacity-80',
              )}
            >
              <CardContent className="p-5">
                <div className="flex items-center gap-2">
                  <MessageSquareText className="h-4 w-4 text-primary" />
                  <h3 className="text-base font-semibold">
                    {msg('store.detail.reviews.writeTitle')}
                  </h3>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="ml-auto h-8 rounded-full px-3 text-xs bg-card/35"
                    onClick={() =>
                      setFormOpen((prev) => {
                        const next = !prev
                        if (
                          next &&
                          !reviewWriteLocked &&
                          !hasTrackedWriteOpenRef.current
                        ) {
                          hasTrackedWriteOpenRef.current = true
                          onTrackContentInteraction?.('review_write_open', {
                            source: 'toggle-button',
                          })
                        }
                        return next
                      })
                    }
                    disabled={reviewWriteLocked || pageTransitionLoading}
                  >
                    {formOpen
                      ? msg('store.detail.reviews.collapse')
                      : msg('store.detail.reviews.expand')}
                  </Button>
                </div>

                <p className="mt-2 text-[15px] text-muted-foreground">
                  {msg('store.detail.reviews.prompt')}
                </p>

                {reviewWriteLocked ? (
                  <div className="mt-4 rounded-2xl border border-primary/25 bg-primary/10 p-4">
                    <p className="text-sm font-semibold">
                      {authStatus === 'loading'
                        ? '로그인 상태를 확인하는 중입니다.'
                        : '로그인 후에만 리뷰 작성, 사진 첨부, 좋아요를 작성할 수 있습니다.'}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {authStatus === 'loading'
                        ? '잠시만 기다려주세요.'
                        : '현재 비로그인 상태입니다'}
                    </p>
                    <div className="mt-3">
                      <Button
                        asChild
                        type="button"
                        size="sm"
                        className="h-9 rounded-xl px-3 text-xs"
                      >
                        <Link href="/login">로그인하기</Link>
                      </Button>
                    </div>
                  </div>
                ) : null}

                {formOpen ? (
                  <div
                    className="mt-4 flex flex-col gap-3"
                    onFocusCapture={() => {
                      if (
                        reviewWriteLocked ||
                        hasTrackedWriteOpenRef.current
                      ) {
                        return
                      }
                      hasTrackedWriteOpenRef.current = true
                      onTrackContentInteraction?.('review_write_open', {
                        source: 'form-focus',
                      })
                    }}
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <RatingPicker
                        label={msg('store.detail.reviews.drink')}
                        value={ratingDrink}
                        onChange={setRatingDrink}
                        disabled={reviewWriteLocked || pageTransitionLoading}
                      />
                      <RatingPicker
                        label={msg('store.detail.reviews.mood')}
                        value={ratingMood}
                        onChange={setRatingMood}
                        disabled={reviewWriteLocked || pageTransitionLoading}
                      />
                      <RatingPicker
                        label={msg('store.detail.reviews.food')}
                        value={ratingFood}
                        onChange={setRatingFood}
                        disabled={reviewWriteLocked || pageTransitionLoading}
                      />
                      <RatingPicker
                        label={msg('store.detail.reviews.value')}
                        value={ratingValue}
                        onChange={setRatingValue}
                        disabled={reviewWriteLocked || pageTransitionLoading}
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <RatingPicker
                        label={msg('store.detail.reviews.overall')}
                        value={ratingOverall}
                        onChange={setRatingOverall}
                        disabled={reviewWriteLocked || pageTransitionLoading}
                      />
                      <div className="rounded-2xl border border-border bg-background/25 p-3">
                        <div className="mb-2 flex items-center gap-2">
                          <Wallet className="h-4 w-4 text-primary" />
                          <p className="text-sm font-semibold">
                            {msg('store.detail.reviews.averageSpend')}
                          </p>
                          <span className="ml-auto text-xs text-muted-foreground">
                            {msg('store.detail.reviews.spendSelect')}
                          </span>
                        </div>
                        <Input
                          type="number"
                          inputMode="numeric"
                          placeholder={msg(
                            'store.detail.reviews.spendPlaceholder',
                          )}
                          value={avgSpend}
                          onChange={(e) => setAvgSpend(e.target.value)}
                          className="h-10"
                          disabled={reviewWriteLocked || pageTransitionLoading}
                        />
                        <p className="mt-1 text-xs text-muted-foreground">
                          {msg('store.detail.reviews.spendHint')}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-border bg-background/25 p-3">
                      <div className="mb-2 flex items-center gap-2">
                        <MessageSquareText className="h-4 w-4 text-primary" />
                        <p className="text-sm font-semibold">
                          {msg('store.detail.reviews.contentLabel')}
                        </p>
                        <span className="ml-auto text-xs text-muted-foreground">
                          {body.trim().length}/400
                        </span>
                      </div>
                      <Textarea
                        value={body}
                        onChange={(e) => setBody(e.target.value.slice(0, 400))}
                        placeholder={msg(
                          'store.detail.reviews.contentPlaceholder',
                        )}
                        className="min-h-28 rounded-2xl bg-background/30"
                        disabled={reviewWriteLocked || pageTransitionLoading}
                      />

                      <div className="mt-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-semibold">
                            <Camera className="h-4 w-4 text-primary" />
                            {msg('store.detail.reviews.photoLabel')}
                            <span className="text-xs font-normal text-muted-foreground">
                              {images.length
                                ? `${images.length}${msg('store.detail.photos.count')}`
                                : msg('store.detail.reviews.spendSelect')}
                            </span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-full bg-card/35 px-3 text-xs"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={
                              reviewWriteLocked || pageTransitionLoading
                            }
                          >
                            {msg('store.detail.reviews.addPhoto')}
                          </Button>
                          <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            accept="image/*"
                            className="hidden"
                            disabled={
                              reviewWriteLocked || pageTransitionLoading
                            }
                            onChange={(e) => {
                              const nextFiles = Array.from(e.target.files || [])
                              if (!nextFiles.length) return
                              setImages((prev) => {
                                const appended = nextFiles.map((file) => ({
                                  id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(16).slice(2)}`,
                                  file,
                                  url: URL.createObjectURL(file),
                                }))
                                return [...prev, ...appended]
                              })
                              e.currentTarget.value = ''
                            }}
                          />
                        </div>

                        {images.length ? (
                          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                            {images.map((img) => (
                              <div
                                key={img.id}
                                className="group relative aspect-square overflow-hidden rounded-2xl border border-border bg-background/25"
                              >
                                <img
                                  src={img.url}
                                  alt="selected"
                                  className="absolute inset-0 h-full w-full object-cover"
                                />
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="outline"
                                  className="absolute right-2 top-2 h-8 w-8 rounded-full bg-card/70 opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100"
                                  onClick={() => {
                                    setImages((prev) => {
                                      const target = prev.find(
                                        (p) => p.id === img.id,
                                      )
                                      if (target)
                                        URL.revokeObjectURL(target.url)
                                      return prev.filter((p) => p.id !== img.id)
                                    })
                                  }}
                                  aria-label={msg(
                                    'store.detail.reviews.removePhoto',
                                  )}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-2 text-xs text-muted-foreground">
                            {msg('store.detail.reviews.uploadHint')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-xl bg-card/35 px-3 text-xs"
                        onClick={resetForm}
                        disabled={reviewWriteLocked || pageTransitionLoading}
                      >
                        {msg('store.detail.reviews.reset')}
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        className="h-9 rounded-xl px-3 text-xs"
                        disabled={
                          reviewWriteLocked ||
                          pageTransitionLoading ||
                          !canSubmit ||
                          isSubmitting
                        }
                      >
                        <Check className="h-4 w-4" />
                        {isSubmitting
                          ? msg('store.detail.reviews.posting')
                          : msg('store.detail.reviews.submit')}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </form>

          <Card
            className={cn('bg-card/55', pageTransitionLoading && 'opacity-80')}
          >
            <CardContent className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-primary" />
                  <p className="text-base font-semibold">
                    {msg('store.detail.reviews.sortFilter')}
                  </p>
                </div>
                <Badge variant="outline">
                  {totalDocs}
                  {msg('store.detail.reviews.resultsSuffix')}
                </Badge>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {(
                  [
                    {
                      key: 'latest',
                      label: msg('store.detail.reviews.latest'),
                    },
                    { key: 'likes', label: msg('store.detail.reviews.likes') },
                    {
                      key: 'rating_desc',
                      label: msg('store.detail.reviews.ratingHigh'),
                    },
                    {
                      key: 'rating_asc',
                      label: msg('store.detail.reviews.ratingLow'),
                    },
                  ] as const
                ).map((o) => (
                  <Button
                    key={o.key}
                    type="button"
                    size="sm"
                    variant={sort === o.key ? 'secondary' : 'outline'}
                    aria-pressed={sort === o.key}
                    onClick={() => {
                      setPage(1)
                      setSort(o.key)
                    }}
                    className={cn(
                      'h-8 rounded-full px-3 text-xs bg-card/35',
                      sort === o.key && 'border-primary/40 bg-primary/15',
                    )}
                    disabled={pageTransitionLoading}
                  >
                    {o.label}
                  </Button>
                ))}

                <Button
                  type="button"
                  size="sm"
                  variant={photosOnly ? 'secondary' : 'outline'}
                  aria-pressed={photosOnly}
                  onClick={() => {
                    setPage(1)
                    setPhotosOnly((v) => !v)
                  }}
                  className={cn(
                    'h-8 rounded-full px-3 text-xs bg-card/35',
                    photosOnly && 'border-primary/40 bg-primary/15',
                  )}
                  disabled={pageTransitionLoading}
                >
                  <ImageIcon className="h-4 w-4" />
                  {msg('store.detail.reviews.photoReview')}
                </Button>
              </div>
            </CardContent>
          </Card>

          <div
            className="flex flex-col gap-3"
            aria-busy={pageTransitionLoading}
          >
            {pageTransitionLoading ? (
              <div className="rounded-2xl border border-border bg-card/45 px-4 py-3 text-sm text-muted-foreground">
                {msg('store.detail.reviews.loading')}
              </div>
            ) : null}
            {reviews.length === 0 ? (
              <Card className="bg-card/55">
                <CardContent className="p-6">
                  <p className="text-[15px] text-muted-foreground">
                    {msg('store.detail.reviews.empty')}
                  </p>
                  <div className="mt-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-xl bg-card/35 px-3 text-xs"
                      onClick={() => {
                        setPhotosOnly(false)
                        setSort('latest')
                      }}
                      disabled={pageTransitionLoading}
                    >
                      {msg('store.detail.reviews.resetFilter')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              reviews.map((r) => (
                <ReviewCard
                  key={r.id}
                  review={r}
                  writeOrder={reviewCountByProfileId.get(r.profile.id) ?? null}
                  onToggleLike={toggleLike}
                  onDelete={deleteReview}
                  disabled={reviewWriteLocked || pageTransitionLoading}
                  isToggling={likingReviewId === r.id}
                  isDeleting={deletingReviewId === r.id}
                />
              ))
            )}
          </div>

          <div className="flex items-center justify-center gap-2 pt-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 rounded-xl bg-card/35 px-3 text-xs"
              disabled={!pageMeta.hasPrevPage || pageTransitionLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              {msg('store.detail.reviews.previous')}
            </Button>

            <div className="flex items-center gap-1.5">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .slice(
                  Math.max(
                    0,
                    Math.min(pageMeta.page - 4, Math.max(0, totalPages - 7)),
                  ),
                  Math.max(7, Math.min(totalPages, pageMeta.page + 3)),
                )
                .map((p) => {
                  const active = p === pageMeta.page
                  return (
                    <Button
                      key={p}
                      type="button"
                      size="sm"
                      variant={active ? 'secondary' : 'outline'}
                      aria-pressed={active}
                      onClick={() => setPage(p)}
                      className={cn(
                        'h-9 w-9 rounded-xl bg-card/35 px-0 text-xs',
                        active && 'border-primary/40 bg-primary/15',
                      )}
                      disabled={pageTransitionLoading}
                    >
                      {p}
                    </Button>
                  )
                })}
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 rounded-xl bg-card/35 px-3 text-xs"
              disabled={!pageMeta.hasNextPage || pageTransitionLoading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              {msg('store.detail.reviews.next')}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
