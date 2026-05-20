'use client'

import * as React from 'react'
import {
  Camera,
  Check,
  Clock,
  Heart,
  Image as ImageIcon,
  MessageSquareText,
  SlidersHorizontal,
  Star,
  Wallet,
  X,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import { Textarea } from '@/components/ui/textarea'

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

type SortKey = 'latest' | 'likes' | 'rating_desc' | 'rating_asc'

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
}: {
  liked: boolean
  count: number
  onToggle: () => void
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      aria-pressed={liked}
      onClick={onToggle}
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
}: {
  label: string
  value: number
  onChange: (next: number) => void
}) {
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
          onValueChange={(v) => onChange(v[0] ?? 0)}
          className="flex-1"
          aria-label={`${label} 평점`}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        0.1 단위로 조절할 수 있어요.
      </p>
    </div>
  )
}

function ReviewCard({
  review,
  onToggleLike,
}: {
  review: StoreReviewModel
  onToggleLike: (id: string) => void
}) {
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
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-base font-semibold">
                  {review.profile.nickname}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {created}
                  </span>
                  {updatedDiffers ? <span>· 수정 {updated}</span> : null}
                  {spend ? (
                    <span className="inline-flex items-center gap-1">
                      <Wallet className="h-4 w-4" />
                      평균 {spend}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Badge className="bg-primary/18 text-primary border border-primary/30">
                  <Star className="mr-1 h-3.5 w-3.5" />
                  {clampRating(review.ratings.overall).toFixed(1)}
                </Badge>
                <LikeButton
                  liked={review.liked_by_me}
                  count={review.like_count}
                  onToggle={() => onToggleLike(review.id)}
                />
              </div>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <RatingBar label="술" value={review.ratings.drink} />
              <RatingBar label="분위기" value={review.ratings.mood} />
              <RatingBar label="음식" value={review.ratings.food} />
              <RatingBar label="가성비" value={review.ratings.value} />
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
                      alt={img.alt || 'review image'}
                      className="absolute inset-0 h-full w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function StoreDetailReviewsTab({
  initialReviews,
  pageSize = 5,
}: {
  initialReviews: StoreReviewModel[]
  pageSize?: number
}) {
  const [sort, setSort] = React.useState<SortKey>('latest')
  const [photosOnly, setPhotosOnly] = React.useState(false)
  const [page, setPage] = React.useState(1)
  const [reviews, setReviews] =
    React.useState<StoreReviewModel[]>(initialReviews)

  React.useEffect(() => {
    setReviews(initialReviews)
  }, [initialReviews])

  const filteredSorted = React.useMemo(() => {
    let list = [...reviews]
    if (photosOnly) list = list.filter((r) => r.images.length > 0)
    switch (sort) {
      case 'latest':
        list.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
        break
      case 'likes':
        list.sort((a, b) => b.like_count - a.like_count)
        break
      case 'rating_desc':
        list.sort((a, b) => b.ratings.overall - a.ratings.overall)
        break
      case 'rating_asc':
        list.sort((a, b) => a.ratings.overall - b.ratings.overall)
        break
    }
    return list
  }, [reviews, photosOnly, sort])

  React.useEffect(() => {
    setPage(1)
  }, [photosOnly, sort])

  const totalPages = Math.max(1, Math.ceil(filteredSorted.length / pageSize))
  const pageSafe = Math.min(page, totalPages)
  const start = (pageSafe - 1) * pageSize
  const pageItems = filteredSorted.slice(start, start + pageSize)

  const summary = React.useMemo(() => {
    const list = filteredSorted
    if (list.length === 0) {
      return {
        count: 0,
        spendAvg: null as number | null,
        ratings: { overall: 0, drink: 0, mood: 0, food: 0, value: 0 },
        verdict: '아직 리뷰가 없어요. 첫 리뷰를 남겨주세요.',
      }
    }
    const sum = {
      overall: 0,
      drink: 0,
      mood: 0,
      food: 0,
      value: 0,
      spend: 0,
      spendCount: 0,
    }
    for (const r of list) {
      sum.overall += r.ratings.overall
      sum.drink += r.ratings.drink
      sum.mood += r.ratings.mood
      sum.food += r.ratings.food
      sum.value += r.ratings.value
      if (typeof r.average_spend === 'number') {
        sum.spend += r.average_spend
        sum.spendCount += 1
      }
    }
    const avg = (n: number) => n / list.length
    const overallAvg = avg(sum.overall)
    const verdict =
      overallAvg >= 4.6
        ? '만족도가 아주 높은 편이에요. 재방문/추천 리뷰가 많은 타입.'
        : overallAvg >= 4.2
          ? '전반적으로 안정적이에요. 분위기와 술 라인업이 강점으로 보여요.'
          : overallAvg >= 3.8
            ? '호불호가 조금 있을 수 있어요. 피크타임/좌석 스타일을 확인해보세요.'
            : '취향에 따라 만족도가 갈릴 수 있어요. 최신 리뷰를 참고해보세요.'
    return {
      count: list.length,
      spendAvg: sum.spendCount ? sum.spend / sum.spendCount : null,
      ratings: {
        overall: overallAvg,
        drink: avg(sum.drink),
        mood: avg(sum.mood),
        food: avg(sum.food),
        value: avg(sum.value),
      },
      verdict,
    }
  }, [filteredSorted])

  const toggleLike = (id: string) => {
    setReviews((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r
        const nextLiked = !r.liked_by_me
        const nextCount = Math.max(0, r.like_count + (nextLiked ? 1 : -1))
        return { ...r, liked_by_me: nextLiked, like_count: nextCount }
      }),
    )
  }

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
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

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

  return (
    <div className="flex flex-col gap-4">
      <Card className="bg-card/55">
        <CardContent className="p-5">
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">리뷰 요약</h3>
            <Badge variant="outline" className="ml-auto">
              {summary.count}개
            </Badge>
          </div>

          <div className="mt-3 rounded-2xl border border-border bg-background/25 p-4">
            <p className="text-sm font-semibold">총평</p>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              {summary.verdict}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-8">
            <div className="h-full">
              <p className="text-sm text-muted-foreground">총점 평균</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight">
                {clampRating(summary.ratings.overall).toFixed(1)}
                <span className="ml-1 text-sm text-muted-foreground">/ 5</span>
              </p>
            </div>
            <div className="min-h-full flex flex-col justify-between ">
              <p className="text-sm text-muted-foreground">평균 지출</p>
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
              <RatingBar label="술" value={summary.ratings.drink} />
              <RatingBar label="분위기" value={summary.ratings.mood} />
              <RatingBar label="음식" value={summary.ratings.food} />
              <RatingBar label="가성비" value={summary.ratings.value} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/55">
        <CardContent className="p-5">
          <div className="flex items-center gap-2">
            <MessageSquareText className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">리뷰 작성</h3>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="ml-auto h-8 rounded-full px-3 text-xs bg-card/35"
              onClick={() => setFormOpen((v) => !v)}
            >
              {formOpen ? '접기' : '열기'}
            </Button>
          </div>

          <p className="mt-2 text-[15px] text-muted-foreground">
            이 가게를 방문하셨나요? 한 줄의 팁도 다음 방문자에게 큰 도움이 돼요.
          </p>

          {formOpen ? (
            <div className="mt-4 flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <RatingPicker
                  label="술"
                  value={ratingDrink}
                  onChange={setRatingDrink}
                />
                <RatingPicker
                  label="분위기"
                  value={ratingMood}
                  onChange={setRatingMood}
                />
                <RatingPicker
                  label="음식"
                  value={ratingFood}
                  onChange={setRatingFood}
                />
                <RatingPicker
                  label="가성비"
                  value={ratingValue}
                  onChange={setRatingValue}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <RatingPicker
                  label="총점"
                  value={ratingOverall}
                  onChange={setRatingOverall}
                />
                <div className="rounded-2xl border border-border bg-background/25 p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-primary" />
                    <p className="text-sm font-semibold">평균 지출</p>
                    <span className="ml-auto text-xs text-muted-foreground">
                      선택
                    </span>
                  </div>
                  <Input
                    type="number"
                    inputMode="numeric"
                    placeholder="예: 3500"
                    value={avgSpend}
                    onChange={(e) => setAvgSpend(e.target.value)}
                    className="h-10"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    1인 기준 예상 지출(엔)로 입력해 주세요.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-background/25 p-3">
                <div className="mb-2 flex items-center gap-2">
                  <MessageSquareText className="h-4 w-4 text-primary" />
                  <p className="text-sm font-semibold">리뷰 내용</p>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {body.trim().length}/400
                  </span>
                </div>
                <Textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value.slice(0, 400))}
                  placeholder="예) 혼자 가기 편했고 사케 추천이 좋았어요. 피크타임은 조금 붐볐습니다."
                  className="min-h-28 rounded-2xl bg-background/30"
                />

                <div className="mt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Camera className="h-4 w-4 text-primary" />
                      사진
                      <span className="text-xs font-normal text-muted-foreground">
                        {images.length ? `${images.length}장` : '선택'}
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-full bg-card/35 px-3 text-xs"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      사진 추가
                    </Button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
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
                                const target = prev.find((p) => p.id === img.id)
                                if (target) URL.revokeObjectURL(target.url)
                                return prev.filter((p) => p.id !== img.id)
                              })
                            }}
                            aria-label="사진 삭제"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-muted-foreground">
                      여러 장을 추가할 수 있어요. 실제 업로드/저장은 아직
                      연결되지 않습니다.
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
                  onClick={() => {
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
                  }}
                >
                  초기화
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-9 rounded-xl px-3 text-xs"
                  disabled={!canSubmit}
                  onClick={() => {
                    // UI only. No persistence.
                    setBody('')
                    setImages((prev) => {
                      for (const img of prev) URL.revokeObjectURL(img.url)
                      return []
                    })
                  }}
                >
                  <Check className="h-4 w-4" />
                  작성하기
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="bg-card/55">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-primary" />
              <p className="text-base font-semibold">정렬 / 필터</p>
            </div>
            <Badge variant="outline">{filteredSorted.length}개 결과</Badge>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {(
              [
                { key: 'latest', label: '최신순' },
                { key: 'likes', label: '좋아요순' },
                { key: 'rating_desc', label: '평점 높은순' },
                { key: 'rating_asc', label: '평점 낮은순' },
              ] as const
            ).map((o) => (
              <Button
                key={o.key}
                type="button"
                size="sm"
                variant={sort === o.key ? 'secondary' : 'outline'}
                aria-pressed={sort === o.key}
                onClick={() => setSort(o.key)}
                className={cn(
                  'h-8 rounded-full px-3 text-xs bg-card/35',
                  sort === o.key && 'border-primary/40 bg-primary/15',
                )}
              >
                {o.label}
              </Button>
            ))}

            <Button
              type="button"
              size="sm"
              variant={photosOnly ? 'secondary' : 'outline'}
              aria-pressed={photosOnly}
              onClick={() => setPhotosOnly((v) => !v)}
              className={cn(
                'h-8 rounded-full px-3 text-xs bg-card/35',
                photosOnly && 'border-primary/40 bg-primary/15',
              )}
            >
              <ImageIcon className="h-4 w-4" />
              사진 리뷰
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        {pageItems.length === 0 ? (
          <Card className="bg-card/55">
            <CardContent className="p-6">
              <p className="text-[15px] text-muted-foreground">
                조건에 맞는 리뷰가 아직 없어요.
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
                >
                  필터 초기화
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          pageItems.map((r) => (
            <ReviewCard key={r.id} review={r} onToggleLike={toggleLike} />
          ))
        )}
      </div>

      <div className="flex items-center justify-center gap-2 pt-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-9 rounded-xl bg-card/35 px-3 text-xs"
          disabled={pageSafe <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          이전
        </Button>

        <div className="flex items-center gap-1.5">
          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .slice(0, 7)
            .map((p) => {
              const active = p === pageSafe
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
          disabled={pageSafe >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
        >
          다음
        </Button>
      </div>
    </div>
  )
}
