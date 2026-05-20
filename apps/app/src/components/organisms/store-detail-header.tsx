'use client'

import * as React from 'react'
import {
  Heart,
  Link as LinkIcon,
  Phone,
  Share2,
  Sparkles,
  Star,
  ThumbsUp,
  Timer,
} from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel'

type LocalizedText = { ko: string; ja: string; en: string }

type RatingSummary = {
  service_type: 'tabelog' | 'google'
  service_url: string
  review_count: number
  rating: number
}

type StoreHeaderModel = {
  id: string
  images: { id: string; alt: string; src: string }[]
  present_title: string
  name: LocalizedText
  categories: string[]
  location_summary: string
  price_per_person: string
  solo_level: number
  mood_tags: string[]
  // stores.rating (AI/internal evaluation score)
  rating: number
  // stores.rating_summaries
  rating_summaries: RatingSummary[]
  business_status: 'open' | 'break' | 'closed' | 'holiday'
  popularity_now: { label: string; level: 1 | 2 | 3 | 4 | 5 }
  ai_summary: LocalizedText
  telephone?: string
}

function t(locale: AppLocale, text: LocalizedText) {
  return text[locale] || text.ko || text.ja || text.en
}

function statusUI(status: StoreHeaderModel['business_status']) {
  switch (status) {
    case 'open':
      return { label: '영업중', variant: 'secondary' as const }
    case 'break':
      return { label: '브레이크타임', variant: 'outline' as const }
    case 'closed':
      return { label: '영업종료', variant: 'outline' as const }
    case 'holiday':
      return { label: '휴무', variant: 'destructive' as const }
  }
}

export function StoreDetailHeader({
  locale,
  store,
}: {
  locale: AppLocale
  store: StoreHeaderModel
}) {
  const [liked, setLiked] = React.useState(false)
  const [favorited, setFavorited] = React.useState(false)

  const name = t(locale, store.name) || store.present_title
  const aiSummary = t(locale, store.ai_summary)
  const status = statusUI(store.business_status)
  const tabelogSummary =
    store.rating_summaries.find((s) => s.service_type === 'tabelog') ?? null
  const googleSummary =
    store.rating_summaries.find((s) => s.service_type === 'google') ?? null

  return (
    <section>
      <div className="flex flex-col">
        <div className="relative">
          <div className="h-[340px] w-full overflow-hidden border-b border-border bg-background/20 md:h-[420px]">
            <Carousel opts={{ loop: true }}>
              <CarouselContent>
                {store.images.map((img) => (
                  <CarouselItem key={img.id}>
                    <div className="relative h-[340px] w-full md:h-[420px]">
                      <img
                        src={img.src}
                        alt={img.alt}
                        className="absolute inset-0 h-full w-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-[radial-gradient(1200px_520px_at_35%_0%,rgba(224,77,58,0.22),transparent_60%),radial-gradient(900px_520px_at_80%_35%,rgba(244,98,74,0.14),transparent_65%)]" />
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="absolute left-4 top-4 bg-card/80 backdrop-blur-sm" />
              <CarouselNext className="absolute left-14 top-4 bg-card/80 backdrop-blur-sm" />
            </Carousel>

            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(11,11,12,0.92),rgba(11,11,12,0.15),rgba(11,11,12,0.05))]" />

            <div className="absolute right-4 top-4 z-20 flex items-center gap-1.5">
              <Button
                type="button"
                size="icon"
                variant="outline"
                className={cn(
                  'h-8 w-8 bg-card/70 backdrop-blur-sm',
                  favorited && 'border-primary/70 bg-primary/15',
                )}
                aria-pressed={favorited}
                onClick={() => setFavorited((v) => !v)}
              >
                <Heart
                  className={cn(
                    'h-4 w-4',
                    favorited ? 'text-primary' : 'text-secondary',
                  )}
                />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className={cn(
                  'h-8 w-8 bg-card/70 backdrop-blur-sm',
                  liked && 'border-primary/70 bg-primary/15',
                )}
                aria-pressed={liked}
                onClick={() => setLiked((v) => !v)}
              >
                <ThumbsUp
                  className={cn(
                    'h-4 w-4',
                    liked ? 'text-primary' : 'text-secondary',
                  )}
                />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-8 w-8 bg-card/70 backdrop-blur-sm"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      globalThis.location?.href ?? '',
                    )
                  } catch {
                    // ignore
                  }
                }}
                aria-label="URL 복사"
              >
                <LinkIcon className="h-4 w-4 text-secondary" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-8 w-8 bg-card/70 backdrop-blur-sm"
                aria-label="공유"
              >
                <Share2 className="h-4 w-4 text-secondary" />
              </Button>
            </div>

            <div className="absolute bottom-4 left-0 right-0 z-10">
              <div className="mx-auto w-full max-w-[960px] px-4 md:px-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Badge variant={status.variant}>{status.label}</Badge>
                      <div className="inline-flex items-center gap-2 rounded-full border border-border bg-[rgba(18,18,20,0.55)] px-2.5 py-1 text-xs text-muted-foreground backdrop-blur-sm">
                        <Sparkles className="h-3.5 w-3.5 text-primary" />
                        등록 이미지 {store.images.length}장
                      </div>
                    </div>
                    <h1 className="truncate text-2xl font-semibold tracking-tight md:text-3xl">
                      {name}
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {store.location_summary} · 1인 {store.price_per_person}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 rounded-xl px-3 text-xs"
                    >
                      리뷰 쓰기
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 rounded-xl px-3 text-xs bg-card/60"
                    >
                      예약 링크
                    </Button>
                    {store.telephone ? (
                      <Button
                        asChild
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-xl px-3 text-xs bg-card/60"
                      >
                        <a href={`tel:${store.telephone}`}>
                          <Phone className="mr-1.5 h-4 w-4" />
                          전화하기
                        </a>
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        {/** TOP 정보 영역 */}
        <div className="mx-auto w-full max-w-[960px] px-4 md:px-6">
          <Card className="relative z-10 mt-4 bg-card/65 shadow-[0_18px_70px_rgba(0,0,0,0.55)] md:mt-4">
            <CardContent className="p-3 md:p-4">
              <div className="flex flex-wrap gap-1.5">
                {store.categories.slice(0, 4).map((c) => (
                  <Badge key={c} variant="outline">
                    {c}
                  </Badge>
                ))}
                <Badge variant="secondary">혼술 LV.{store.solo_level}</Badge>
                {store.mood_tags.slice(0, 8).map((tag) => (
                  <Badge key={tag} variant="outline">
                    {tag}
                  </Badge>
                ))}
              </div>

              <div className="mt-3 grid gap-2 md:grid-cols-3">
                <Card className="bg-background/35">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-muted-foreground">
                        자체 평가
                      </p>
                      <div className="flex items-center gap-1 text-xs">
                        <Star className="h-4 w-4 text-primary" />
                        <span className="font-semibold">
                          {store.rating.toFixed(1)}
                        </span>
                        <span className="text-muted-foreground">/ 10</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-background/35">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-muted-foreground">
                        Tabelog
                      </p>
                      <div className="flex items-center gap-1 text-xs">
                        <Star className="h-4 w-4 text-secondary" />
                        <span className="font-semibold">
                          {typeof tabelogSummary?.rating === 'number'
                            ? tabelogSummary.rating.toFixed(1)
                            : '-'}
                        </span>
                        <span className="text-muted-foreground">
                          {tabelogSummary ? `(${tabelogSummary.review_count})` : ''}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-background/35">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-muted-foreground">
                        Google
                      </p>
                      <div className="flex items-center gap-1 text-xs">
                        <Star className="h-4 w-4 text-secondary" />
                        <span className="font-semibold">
                          {typeof googleSummary?.rating === 'number'
                            ? googleSummary.rating.toFixed(1)
                            : '-'}
                        </span>
                        <span className="text-muted-foreground">
                          {googleSummary ? `(${googleSummary.review_count})` : ''}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Separator className="my-3 opacity-60" />

              <div className="grid gap-2 md:grid-cols-[1fr_240px] md:items-start">
                <div className="rounded-2xl border border-border bg-background/25 p-3">
                  <div className="mb-1 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" />
                    <p className="text-xs font-semibold">AI 요약</p>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {aiSummary || '이 매장의 분위기와 포인트를 정리 중입니다.'}
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-background/25 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-semibold">인기 시간대</p>
                    <Badge variant="outline">
                      <Timer className="h-3.5 w-3.5" />
                      {store.popularity_now.label}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full border border-border bg-background/50">
                      <div
                        className="h-full bg-primary/75 transition-[width] duration-300"
                        style={{
                          width: `${(store.popularity_now.level / 5) * 100}%`,
                        }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {store.popularity_now.level}/5
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    지금 분위기를 가볍게 참고해보세요.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  )
}

export type { StoreHeaderModel }
