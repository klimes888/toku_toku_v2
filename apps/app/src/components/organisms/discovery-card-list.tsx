'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  Activity,
  Bookmark,
  DoorOpen,
  Flame,
  MapPin,
  Minus,
  Sparkles,
  Star,
  X,
  CircleDollarSign,
} from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

export type StoreCard = {
  id: string
  imageUrl?: string
  name: { ko: string; ja: string; en: string }
  region: string
  area: string
  imageSeed: string
  openState: 'open' | 'closed'
  openLabel: string
  todayHours: string
  lastOrder?: string | null
  categories: string[]
  crowd: { label: string; level: 0 | 1 | 2 | 3 | 4 | 5 }
  priceCategory: string
  priceAvg?: string | null
  storeCategory: string
  drinkCategory: string
  rating: number
  solo: number // 1-5
  talk: number // 1-5
  local: number // 1-5
  tags: string[]
  special: string[]
  reason: string
  coordinates: { lat: string; lng: string }
}

export const DUMMY_STORES: StoreCard[] = [
  {
    id: 'store_1',
    name: { ko: '이자카야 토쿠', ja: '居酒屋トク', en: 'Izakaya Toku' },
    region: '후쿠오카',
    area: '하카타',
    imageSeed: 'TOKU',
    openState: 'open',
    openLabel: '영업중',
    todayHours: '17:00 ~ 01:00',
    lastOrder: '00:30',
    categories: ['이자카야', '야키토리', '사케바'],
    crowd: { label: '보통', level: 3 },
    priceCategory: '3,000엔 ~ 5,000엔',
    storeCategory: '이자카야',
    drinkCategory: '하이볼',
    rating: 4.4,
    solo: 4,
    talk: 3,
    local: 4,
    tags: ['카운터석', '사케', '혼술 환영', '조도 낮음'],
    special: ['hidden', 'retro'],
    reason: '카운터 중심이라 혼자 가도 자연스럽고, 하이볼 라인업이 좋아요.',
    coordinates: { lat: '33.55434546710058', lng: '33.55434546710058' },
  },
]

function t(locale: AppLocale, v: StoreCard['name']) {
  return v[locale] || v.ko || v.ja || v.en
}

function dummyImg(seed: string) {
  return `https://placehold.co/800x600/png?text=${encodeURIComponent(seed)}`
}

function crowdTone(level: 0 | 1 | 2 | 3 | 4 | 5) {
  if (level >= 5) return '매우 붐빔'
  if (level === 4) return '붐빔'
  if (level === 3) return '보통'
  if (level === 2) return '여유'
  if (level === 0) return '정보 없음'
  return '한산'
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
  locale: AppLocale
  loading: boolean
  stores: StoreCard[]
  page: number
  totalPages: number
  onChangePage: (next: number) => void
  onResetFilters: () => void
}

export function DiscoveryCardList({
  locale,
  loading,
  stores,
  page,
  totalPages,
  onChangePage,
  onResetFilters,
}: Props) {
  const [expandedId, setExpandedId] = React.useState<string | null>(null)
  const expanded = expandedId
    ? (stores.find((s) => s.id === expandedId) ?? null)
    : null
  console.log('stores ===>', stores)
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="bg-card/45">
                <CardContent className="p-4">
                  <div className="h-40 w-full rounded-2xl bg-background/20" />
                  <div className="mt-4 h-5 w-2/3 rounded bg-background/20" />
                  <div className="mt-2 h-4 w-1/2 rounded bg-background/15" />
                  <div className="mt-4 h-20 w-full rounded-2xl bg-background/15" />
                </CardContent>
              </Card>
            ))
          : stores.map((store) => (
              <Card
                key={store.id}
                className="group gap-0 overflow-hidden py-0 bg-card/55 shadow-[0_12px_40px_rgba(0,0,0,0.25)]"
              >
                <div className="relative h-55 overflow-hidden">
                  <img
                    src={store.imageUrl || dummyImg(store.imageSeed)}
                    alt={t(locale, store.name)}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(10,10,11,0.88),rgba(10,10,11,0.12))]" />
                  <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                    <Badge className="bg-primary text-primary-foreground">
                      {store.openLabel}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="bg-background/50 text-white font-bold"
                    >
                      <Star className="mr-1 h-3.5 w-3.5 text-secondary" />
                      {store.rating.toFixed(1)}
                    </Badge>
                  </div>
                </div>

                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-lg font-semibold tracking-tight">
                        {t(locale, store.name)}
                      </p>
                      <div className="flex flex-row gap-3">
                        <p className="mt-1 flex items-center text-nowrap gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5 text-secondary" />
                          {/* {store.region} ·  */}
                          {store.area}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                          <CircleDollarSign className="h-3.5 w-3.5 text-secondary" />
                          {store.priceAvg}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-background/20 text-foreground transition hover:bg-card/55 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
                        aria-label="북마크"
                      >
                        <Bookmark className="h-4 w-4 text-secondary" />
                      </button>
                    </div>
                  </div>

                  {/* <div className="mt-4 grid gap-2">
                    <SummaryLine label="오늘" value={store.todayHours} />
                    <SummaryLine
                      label="혼잡도"
                      value={`${store.crowd.label} (${store.crowd.level}/5)`}
                    />
                    <SummaryLine label="카테고리" value={store.storeCategory} />
                  </div> */}

                  <Separator className="my-4 opacity-60" />

                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {store.reason}
                  </p>

                  <div className="relative h-8 mt-4 overflow-hidden">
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
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 flex-1 rounded-xl bg-card/35 text-xs"
                      onClick={() => setExpandedId(store.id)}
                    >
                      펼쳐보기
                    </Button>
                    <Button
                      type="button"
                      className="h-10 rounded-xl px-3 text-xs"
                      asChild
                    >
                      <Link href={`/store/${store.id}`}>상세 페이지</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
      </div>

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

      {!loading && stores.length === 0 ? (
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

      {expanded ? (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            className="absolute inset-0 bg-black/55"
            aria-label="닫기"
            onClick={() => setExpandedId(null)}
          />

          <div className="absolute inset-x-0 top-16 bottom-0 mx-auto w-full max-w-[980px] px-4 pb-6 md:px-6">
            <div className="h-full overflow-hidden rounded-3xl border border-border bg-card/75 shadow-[0_24px_80px_rgba(0,0,0,0.55)] backdrop-blur-md">
              <div className="flex items-center justify-between gap-3 border-b border-border bg-background/15 px-4 py-3 md:px-6">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold">
                    {t(locale, expanded.name)}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 text-secondary" />
                    {expanded.region} · {expanded.area}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExpandedId(null)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card/50 text-foreground transition hover:bg-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
                  aria-label="닫기"
                >
                  <X className="h-4 w-4 text-secondary" />
                </button>
              </div>

              <div className="h-[calc(100%-56px)] overflow-y-auto p-4 md:p-6">
                <div className="grid gap-4 md:grid-cols-[1.2fr_0.8fr] md:items-start">
                  <div className="overflow-hidden rounded-2xl border border-border bg-background/20">
                    <img
                      src={expanded.imageUrl || dummyImg(expanded.imageSeed)}
                      alt={t(locale, expanded.name)}
                      className="h-64 w-full object-cover md:h-72"
                    />
                  </div>

                  <div className="grid gap-3">
                    <Card className="bg-background/20">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2">
                          <Star className="h-4 w-4 text-secondary" />
                          <p className="text-sm font-semibold">
                            평점 {expanded.rating.toFixed(1)}
                          </p>
                        </div>
                        <p className="mt-2 text-sm text-muted-foreground">
                          {expanded.reason}
                        </p>
                      </CardContent>
                    </Card>

                    <Card className="bg-background/20">
                      <CardContent className="grid gap-2 p-4">
                        <div className="flex items-center gap-2 text-sm font-semibold">
                          <DoorOpen className="h-4 w-4 text-secondary" />
                          오늘 영업
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {expanded.todayHours}
                        </p>
                        {expanded.lastOrder ? (
                          <p className="text-xs text-muted-foreground">
                            라스트 오더 {expanded.lastOrder}
                          </p>
                        ) : null}
                      </CardContent>
                    </Card>

                    <Card className="bg-background/20">
                      <CardContent className="grid gap-2 p-4">
                        <div className="flex items-center gap-2 text-sm font-semibold">
                          <Activity className="h-4 w-4 text-secondary" />
                          분위기 지표
                        </div>
                        <div className="grid gap-2">
                          <SummaryLine label="혼술" value={expanded.solo} />
                          <SummaryLine label="대화" value={expanded.talk} />
                          <SummaryLine label="로컬" value={expanded.local} />
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>

                <Separator className="my-6 opacity-60" />

                <div className="grid gap-4 md:grid-cols-3">
                  <Card className="bg-background/20 md:col-span-2">
                    <CardContent className="p-4">
                      <h3 className="text-base font-semibold">태그</h3>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {expanded.tags.map((tag) => (
                          <Badge
                            key={tag}
                            variant="outline"
                            className="bg-background/25"
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-background/20">
                    <CardContent className="p-4">
                      <h3 className="text-base font-semibold">조건 요약</h3>
                      <div className="mt-3 grid gap-2">
                        <SummaryLine
                          label="카테고리"
                          value={expanded.storeCategory}
                        />
                        <SummaryLine
                          label="가격대"
                          value={expanded.priceCategory}
                        />
                        <SummaryLine
                          label="추천 술"
                          value={expanded.drinkCategory}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="mt-6 flex flex-wrap gap-2">
                  <Button className="h-10 rounded-xl" asChild>
                    <Link href={`/store/${expanded.id}`}>상세로 이동</Link>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-10 rounded-xl bg-card/35"
                  >
                    <Flame className="mr-2 h-4 w-4 text-secondary" />
                    추천 저장
                  </Button>
                  <Button
                    variant="outline"
                    className="h-10 rounded-xl bg-card/35"
                  >
                    <Minus className="mr-2 h-4 w-4 text-secondary" />
                    관심 없음
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
