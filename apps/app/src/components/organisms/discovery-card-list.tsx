'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  Bookmark,
  ThumbsUp,
  MapPin,
  Sparkles,
  Star,
  CircleDollarSign,
} from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

export type StoreCard = {
  id: string
  imageUrl?: string
  matchScore?: number | null
  popularity?: {
    calculatedAt?: string | null
    isTrending: boolean
    rank?: number | null
    score?: number | null
    trendConsecutiveGrowthDays?: number | null
    trendDirection?: string | null
    trendRatio?: number | null
  } | null
  name: { ko: string; ja: string; en: string }
  region: string
  area: string
  storeCategory: string
  drinkCategory: string
  imageSeed: string
  openState: 'open' | 'closed'
  openLabel: string
  hasOpeningHours?: boolean
  todayHours: string
  lastOrder?: string | null
  categories: string[]
  crowd: { label: string; level: 0 | 1 | 2 | 3 | 4 | 5 }
  priceCategory: string
  priceAvg?: string | null
  genres: string[]
  rating: number
  solo: number // 1-5
  talk: number // 1-5
  local: number // 1-5
  tags: string[]
  special: string[]
  matchVector?: {
    key: string
    label: string
    score: number
  }[]
  reason: Record<string, string>
  coordinates: { lat: string; lng: string }
}

function t(locale: AppLocale, v: StoreCard['name']) {
  return v[locale] || v.ko || v.ja || v.en
}

function dummyImg(seed: string) {
  return `https://placehold.co/800x600/png?text=${encodeURIComponent(seed)}`
}

function crowdTone(level: 0 | 1 | 2 | 3 | 4 | 5) {
  if (level === 5) return '매우 붐빔'
  if (level === 4) return '붐빔'
  // if (level === 3) return '보통'
  // if (level === 2) return '여유'
  // if (level === 0) return '정보 없음'
  // return '한산'
  return null
}

function getMatchVectorMajorKey(key: string): string {
  const major = key.split(':', 1)[0]?.trim().toLowerCase()
  return major || key.trim().toLowerCase()
}

function getVisibleMatchVector(matchVector: StoreCard['matchVector']) {
  const picked = new Set<string>()

  return [...(matchVector ?? [])]
    .sort((left, right) => right.score - left.score)
    .filter((item) => item.score >= 0.8)
    .filter((item) => {
      const majorKey = getMatchVectorMajorKey(item.key)
      if (picked.has(majorKey)) return false
      picked.add(majorKey)
      return true
    })
    .slice(0, 3)
}

function SummaryLine({
  label,
  value,
}: {
  label: string
  value: React.ReactNode
}) {
  return (
    <div className="flex w-full items-center justify-between gap-3 rounded-xl bg-background/25 px-3 py-2">
      <span className="text-xs font-semibold text-muted-foreground">
        {label}
      </span>
      <span className="text-xs font-semibold text-foreground/85">{value}</span>
    </div>
  )
}

type Props = {
  disablePageScrollOnChange?: boolean
  hideEmptyState?: boolean
  hideFooter?: boolean
  locale: AppLocale
  loading: boolean
  sort: string
  stores: StoreCard[]
  page: number
  totalPages: number
  onChangePage: (next: number) => void
  onResetFilters: () => void
}

export function DiscoveryCardList({
  disablePageScrollOnChange = false,
  hideEmptyState = false,
  hideFooter = false,
  locale,
  loading,
  sort,
  stores,
  page,
  totalPages,
  onChangePage,
  onResetFilters,
}: Props) {
  const [expandedId, setExpandedId] = React.useState<string | null>(null)
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const previousPageRef = React.useRef(page)

  React.useEffect(() => {
    if (disablePageScrollOnChange) {
      previousPageRef.current = page
      return
    }
    if (previousPageRef.current === page) return
    previousPageRef.current = page
    contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [disablePageScrollOnChange, page])

  return (
    <div ref={contentRef}>
      <div className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => (
              <Card
                key={i}
                className="border border-border/60 bg-white/90 shadow-sm dark:bg-card/45 dark:shadow-[0_12px_40px_rgba(0,0,0,0.3)]"
              >
                <CardContent className="p-4">
                  <div className="h-40 w-full rounded-2xl bg-background/20" />
                  <div className="mt-4 h-5 w-2/3 rounded bg-background/20" />
                  <div className="mt-2 h-4 w-1/2 rounded bg-background/15" />
                  <div className="mt-4 h-20 w-full rounded-2xl bg-background/15" />
                </CardContent>
              </Card>
            ))
          : stores.map((store) => {
              const crowd = crowdTone(store.crowd.level)
              const isExpanded = expandedId === store.id
              const matchVector = getVisibleMatchVector(store.matchVector)
              return (
                <Card
                  key={store.id}
                  className={cn(
                    'group relative h-[477px] gap-0 overflow-visible border border-border/60 bg-white/92 py-0 shadow-[0_12px_30px_rgba(15,23,42,0.08)] dark:bg-card/55 dark:shadow-[0_12px_40px_rgba(0,0,0,0.25)]',
                    isExpanded && 'z-30',
                  )}
                >
                  <div className="relative z-10 h-55 overflow-hidden rounded-t-xl">
                    <img
                      src={store.imageUrl || dummyImg(store.imageSeed)}
                      alt={t(locale, store.name)}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(15,23,42,0.88),rgba(15,23,42,0.08))] dark:bg-[linear-gradient(to_top,rgba(10,10,11,0.88),rgba(10,10,11,0.12))]" />
                    <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                      {store.openLabel ? (
                        <Badge className="bg-primary text-primary-foreground shadow-sm dark:bg-primary dark:text-primary-foreground">
                          {store.openLabel}
                        </Badge>
                      ) : null}
                      {typeof store.matchScore === 'number' ? (
                        <Badge className="bg-slate-200 text-slate-900 shadow-sm dark:bg-secondary dark:text-secondary-foreground">
                          <Sparkles className="mr-1 h-3.5 w-3.5" />
                          {Math.round(store.matchScore)}%
                        </Badge>
                      ) : null}
                      <Badge
                        variant="outline"
                        className="border-border/70 bg-white/90 text-slate-900 shadow-sm text-sm font-bold dark:bg-background/50 dark:text-white"
                      >
                        <Star className="mr-1 text-slate-500 dark:text-secondary" size={16} />
                        {store.rating.toFixed(1)}
                      </Badge>
                    </div>
                    {crowd ? (
                      <div className="absolute right-4 top-4 flex flex-wrap gap-2">
                        <Badge className="bg-slate-900 text-white shadow-sm dark:bg-accent dark:text-primary-foreground">
                          {crowd}
                        </Badge>
                      </div>
                    ) : null}
                    {matchVector.length ? (
                      <div className="absolute bottom-2 left-2 flex flex-wrap gap-2">
                        {matchVector.map((item) => (
                          <Badge
                            key={item.key}
                            variant="outline"
                            className="flex items-center gap-1 rounded-full border-border/70 bg-white/88 px-3 py-1 text-xs font-bold text-slate-800 shadow-sm dark:bg-background/35 dark:text-white"
                          >
                            <ThumbsUp className="text-slate-500 dark:text-secondary" size={14} />
                            <span>{item.label}</span>
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <CardContent className="relative p-0">
                    <div
                      className={cn(
                        'absolute inset-x-0 top-0 z-20 rounded-b-xl border-t border-border/60 bg-white/92 p-4 transition-all duration-300 dark:bg-card/55 dark:shadow-[20px_28px_40px_-28px_rgba(0,0,0,0.55)]',
                        isExpanded
                          ? 'min-h-[430px] bg-white shadow-[20px_28px_40px_-28px_rgba(15,23,42,0.18)] dark:bg-card dark:shadow-[20px_28px_40px_-28px_rgba(0,0,0,0.55)]'
                          : 'min-h-[257px]',
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p
                            className={cn(
                              'text-lg font-semibold tracking-tight',
                              isExpanded ? '' : 'truncate',
                            )}
                          >
                            {t(locale, store.name)}
                          </p>
                          <div className="flex flex-row gap-3">
                            <p className="mt-1 flex items-center text-nowrap gap-1 text-xs text-muted-foreground">
                              <MapPin className="h-3.5 w-3.5 text-slate-400 dark:text-secondary" />
                              {/* {store.region} ·  */}
                              {store.area}
                            </p>
                            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                              <CircleDollarSign className="h-3.5 w-3.5 text-slate-400 dark:text-secondary" />
                              {store.priceAvg}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-background/20 text-foreground transition hover:bg-card/55 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring dark:bg-card/35 dark:text-white dark:hover:bg-card/55"
                            aria-label="북마크"
                          >
                            <Bookmark className="h-4 w-4 text-secondary dark:text-secondary" />
                          </button>
                        </div>
                      </div>

                      <Separator className="my-4 opacity-60" />

                      <p
                        className={cn(
                          'text-sm text-muted-foreground',
                          !isExpanded ? 'line-clamp-2' : '',
                        )}
                      >
                        {store.reason.summary}
                      </p>

                      {/* {isPopularityMode && popularity?.rank != null ? (
                        <div className="mt-4 flex flex-wrap gap-2">
                          <Badge
                            variant="outline"
                            className="bg-background/25 text-foreground"
                          >
                            인기 랭킹 {popularity.rank}위
                          </Badge>
                          {popularity.isTrending ? (
                            <Badge
                              variant="outline"
                              className="bg-background/25 text-foreground"
                            >
                              상승률 x{(popularity.trendRatio ?? 1).toFixed(2)}
                            </Badge>
                          ) : null}
                        </div>
                      ) : null} */}

                      <div
                        className={cn(
                          'relative mt-4 transition-all duration-300',
                          isExpanded
                            ? 'overflow-visible'
                            : 'h-8 overflow-hidden',
                        )}
                      >
                        <div className="flex flex-wrap gap-2">
                          {store.tags.map((tag) => (
                            <Badge
                              key={tag}
                              variant="outline"
                              className="shrink-0 bg-background/25"
                            >
                              {tag}
                            </Badge>
                          ))}
                        </div>
                        {!isExpanded ? (
                          <div className="pointer-events-none absolute bottom-0 right-0 top-0 w-10 bg-gradient-to-l from-card to-transparent" />
                        ) : null}
                      </div>

                      {isExpanded ? (
                        <div className="mt-4 grid gap-2 rounded-2xl border border-border bg-background/20 p-3">
                          <SummaryLine label="오늘" value={store.todayHours} />
                          {/* <SummaryLine
                            label="혼잡도"
                            value={`${store.crowd.label} (${store.crowd.level}/5)`}
                          /> */}
                          <SummaryLine
                            label="카테고리"
                            value={store.categories.join(' / ')}
                          />
                        </div>
                      ) : null}

                      <div className="mt-4 flex items-center justify-between gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          className="h-10 flex-1 rounded-xl bg-card/35 text-xs"
                          onClick={() =>
                            setExpandedId(isExpanded ? null : store.id)
                          }
                        >
                          {isExpanded ? '접기' : '펼쳐보기'}
                        </Button>
                        <Button
                          type="button"
                          className="h-10 rounded-xl px-3 text-xs"
                          asChild
                        >
                          <Link href={`/store/${store.id}`}>상세 페이지</Link>
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
      </div>

      {!hideFooter ? (
        <div className="mt-6 flex items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-xl bg-card/35"
            disabled={page <= 1}
            onClick={() => onChangePage(Math.max(1, page - 1))}
          >
            이전
          </Button>
          <div className="rounded-xl border border-border bg-card/55 px-3 py-2 text-xs">
            {page} / {totalPages}
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-xl bg-card/35"
            disabled={page >= totalPages}
            onClick={() => onChangePage(Math.min(totalPages, page + 1))}
          >
            다음
          </Button>
        </div>
      ) : null}

      {!hideEmptyState && !loading && stores.length === 0 ? (
        <Card className="mt-6 bg-card/55">
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <h3 className="text-lg font-semibold">
                조건에 맞는 매장이 없어요
              </h3>
            </div>
            <p className="mt-3 text-base text-muted-foreground">
              필터를 조금만 풀어보면 더 많은 술자리가 보여요.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button
                type="button"
                className="h-10 rounded-xl"
                onClick={onResetFilters}
              >
                필터 초기화
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-xl bg-card/35"
              >
                조건 조정
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
