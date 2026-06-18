'use client'

import * as React from 'react'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import type { AppLocale } from '@/i18n/locales'

type OpenState = 'all' | 'open' | 'closed'

type LocalizedText = { ko: string; en: string; ja: string }
type LocalizedAddress = {
  ko: { address_locality: string; address_region: string }
  en: { address_locality: string; address_region: string }
  ja: { address_locality: string; address_region: string }
}

type StoreCardItem = {
  id: string
  present_title: string
  name: LocalizedText
  descript: LocalizedText
  summary: LocalizedText
  address: LocalizedAddress
  lat: string
  lng: string
  total_rating: number
  price_avg: string
}

type DiscoveryCardContentProps = {
  locale: AppLocale
  query: string
  onChangeQuery: (next: string) => void
  storeCategory: string
  onChangeStoreCategory: (next: string) => void
  drinkCategory: string
  onChangeDrinkCategory: (next: string) => void
  priceCategory: string
  onChangePriceCategory: (next: string) => void
  openState: OpenState
  onChangeOpenState: (next: OpenState) => void
  onResetFilters: () => void
  storeCategories: string[]
  drinkCategories: string[]
  priceCategories: string[]
}

function CustomSlider({
  label,
  enabled,
  value,
  onToggle,
  onChange,
}: {
  label: string
  enabled: boolean
  value: number
  onToggle: (next: boolean) => void
  onChange: (next: number) => void
}) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggle(!enabled)}
            className={[
              'h-6 rounded-md border px-1.5 text-[10px] font-semibold transition',
              enabled
                ? 'border-border bg-background/70 text-muted-foreground hover:bg-card'
                : 'border-primary bg-primary text-primary-foreground',
            ].join(' ')}
            aria-pressed={!enabled}
          >
            전체
          </button>
          <span className="rounded-full border border-border bg-background/70 px-1.5 py-0.5 text-[10px] text-foreground">
            {enabled ? value : '-'}
          </span>
        </div>
      </div>
      <Slider
        value={[value]}
        min={1}
        max={5}
        step={1}
        disabled={!enabled}
        onValueChange={(v) => {
          if (!enabled) onToggle(true)
          onChange(v[0] ?? 3)
        }}
        className="py-1"
      />
    </div>
  )
}

const SORT_OPTIONS = ['추천순', '평점순', '최신순']

const DUMMY_STORE: StoreCardItem = {
  id: 'store_1',
  present_title: '이자카야 토쿠',
  name: {
    ko: '이자카야 토쿠',
    en: 'Izakaya Toku',
    ja: '居酒屋トク',
  },
  descript: {
    ko: '카운터 중심의 따뜻한 분위기',
    en: 'Warm counter-focused atmosphere',
    ja: 'カウンター中心の温かい雰囲気',
  },
  summary: {
    ko: '퇴근 후 혼술과 가벼운 대화에 잘 맞는 아늑한 이자카야입니다.',
    en: 'A cozy izakaya perfect for solo drinks and casual chats.',
    ja: '仕事帰りの一人飲みと気軽な会話に合う、居心地の良い居酒屋です。',
  },
  address: {
    ko: { address_locality: '후쿠오카시', address_region: '하카타구' },
    en: { address_locality: 'Fukuoka', address_region: 'Hakata' },
    ja: { address_locality: '福岡市', address_region: '博多区' },
  },
  lat: '33.5902',
  lng: '130.4017',
  total_rating: 4.6,
  price_avg: '¥¥',
}

function titleByLocale(item: StoreCardItem, locale: AppLocale) {
  return item.name[locale] || item.present_title
}

function summaryByLocale(item: StoreCardItem, locale: AppLocale) {
  return item.summary[locale] || item.descript[locale]
}

function locationByLocale(item: StoreCardItem, locale: AppLocale) {
  const address = item.address[locale]
  return `${address.address_locality} · ${address.address_region}`
}

export function DiscoveryCardContent({
  locale,
  query,
  onChangeQuery,
  storeCategory,
  onChangeStoreCategory,
  drinkCategory,
  onChangeDrinkCategory,
  priceCategory,
  onChangePriceCategory,
  openState,
  onChangeOpenState,
  onResetFilters,
  storeCategories,
  drinkCategories,
  priceCategories,
}: DiscoveryCardContentProps) {
  const [sort, setSort] = React.useState(SORT_OPTIONS[0] ?? '추천순')
  const [soloLevelEnabled, setSoloLevelEnabled] = React.useState(false)
  const [talkFreedomEnabled, setTalkFreedomEnabled] = React.useState(false)
  const [localVibeEnabled, setLocalVibeEnabled] = React.useState(false)
  const [soloLevel, setSoloLevel] = React.useState(3)
  const [talkFreedom, setTalkFreedom] = React.useState(3)
  const [localVibe, setLocalVibe] = React.useState(3)
  const [loading, setLoading] = React.useState(true)
  const [page, setPage] = React.useState(1)
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const previousPageRef = React.useRef(page)
  const pageSize = 8

  React.useEffect(() => {
    setLoading(true)
    const id = window.setTimeout(() => setLoading(false), 700)
    return () => window.clearTimeout(id)
  }, [
    query,
    sort,
    storeCategory,
    drinkCategory,
    priceCategory,
    openState,
    page,
    soloLevelEnabled,
    talkFreedomEnabled,
    localVibeEnabled,
    soloLevel,
    talkFreedom,
    localVibe,
  ])

  React.useEffect(() => {
    if (previousPageRef.current === page) return
    previousPageRef.current = page
    contentRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }, [page])

  const allItems = [DUMMY_STORE]
  const totalPages = Math.max(1, Math.ceil(allItems.length / pageSize))
  const start = (page - 1) * pageSize
  const items = allItems.slice(start, start + pageSize)

  return (
    <section ref={contentRef} className="absolute inset-0 z-10 overflow-y-auto pt-16 pb-10">
      <div className="mx-auto w-full max-w-[1200px] px-4 md:px-6">
        <div className="mb-4 flex flex-col gap-2.5">
          <div className="max-w-3xl">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              오늘은 어떤 이자카야로 갈까요?
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground md:text-base">
              카드형 추천과 지도 탐색을 오가며 취향과 동선에 딱 맞는 매장을 찾아보세요.
            </p>
          </div>
        </div>

        <Card className="bg-card/55 py-0 shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
          <CardContent className="px-4 py-3 md:px-5">
            <div className="grid gap-2.5 md:grid-cols-[1fr_220px]">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => onChangeQuery(event.currentTarget.value)}
                placeholder="매장명, 태그, 분위기 검색"
                className="h-9 pl-8 text-xs"
              />
            </div>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="mt-3 rounded-xl border border-dashed border-primary/45 bg-primary/8 p-3">
            <p className="mb-2 text-sm font-semibold text-primary">취향 레벨 필터</p>
            <div className="grid gap-2.5">
              <div className="grid gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                    혼술 레벨
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSoloLevelEnabled((prev) => !prev)}
                      className={[
                        'h-6 rounded-md border px-1.5 text-[10px] font-semibold transition',
                        soloLevelEnabled
                          ? 'border-border bg-background/70 text-muted-foreground hover:bg-card'
                          : 'border-primary bg-primary text-primary-foreground',
                      ].join(' ')}
                      aria-pressed={!soloLevelEnabled}
                    >
                      전체
                    </button>
                    <span className="rounded-full border border-border bg-background/70 px-1.5 py-0.5 text-[10px] text-foreground">
                      {soloLevelEnabled ? soloLevel : '-'}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <button
                      key={level}
                      type="button"
                      aria-pressed={soloLevelEnabled && soloLevel === level}
                      onClick={() => {
                        if (!soloLevelEnabled) setSoloLevelEnabled(true)
                        setSoloLevel(level)
                      }}
                      className={[
                        'h-7 rounded-lg border text-[11px] font-semibold transition',
                        soloLevelEnabled && soloLevel === level
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background/65 text-foreground hover:bg-card',
                      ].join(' ')}
                    >
                      LV.{level}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-2 md:grid-cols-2">
                <CustomSlider
                  label="대화 참여 자유도"
                  enabled={talkFreedomEnabled}
                  value={talkFreedom}
                  onToggle={setTalkFreedomEnabled}
                  onChange={setTalkFreedom}
                />
                <CustomSlider
                  label="로컬 지향"
                  enabled={localVibeEnabled}
                  value={localVibe}
                  onToggle={setLocalVibeEnabled}
                  onChange={setLocalVibe}
                />
              </div>
            </div>
          </div>

          <div className="mt-3 grid gap-2 md:grid-cols-2">
            <Select value={storeCategory} onValueChange={onChangeStoreCategory}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="가게 범주" />
              </SelectTrigger>
              <SelectContent>
                {storeCategories.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={drinkCategory} onValueChange={onChangeDrinkCategory}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="술 범주" />
              </SelectTrigger>
              <SelectContent>
                {drinkCategories.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={priceCategory} onValueChange={onChangePriceCategory}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="가격 범주" />
              </SelectTrigger>
              <SelectContent>
                {priceCategories.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button
              type="button"
              onClick={() => onChangeOpenState(openState === 'open' ? 'all' : 'open')}
              className="h-9 rounded-lg border border-border bg-background/65 px-3 text-xs font-semibold transition hover:bg-card md:col-span-1"
            >
              현재 운영중
            </button>
            <div className="flex items-center justify-end gap-2 md:col-span-2">
              <span className="rounded-full border border-secondary/30 bg-secondary/25 px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
                총 {allItems.length}곳
              </span>
              <Button type="button" variant="outline" className="h-9 rounded-lg text-xs" onClick={onResetFilters}>
                초기화
              </Button>
            </div>
          </div>

          <div className="mt-2.5 text-xs text-muted-foreground">
            태그 입력도 전체 검색에 포함돼요. 예) #사케, #혼술, #카운터석
          </div>
          </CardContent>
        </Card>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {loading
            ? Array.from({ length: 4 }).map((_, index) => (
                <Card key={`skeleton-${index}`} className="bg-card/50 py-0 shadow-sm">
                  <CardContent className="px-0 py-4">
                    <Skeleton className="h-28 w-full rounded-lg bg-muted/45" />
                    <Skeleton className="mt-2.5 h-3.5 w-2/3 rounded bg-muted/45" />
                    <Skeleton className="mt-1.5 h-3 w-1/2 rounded bg-muted/35" />
                    <Skeleton className="mt-2.5 h-10 w-full rounded bg-muted/35" />
                    <Skeleton className="mt-2.5 h-3 w-1/3 rounded bg-muted/35" />
                  </CardContent>
                </Card>
              ))
            : items.map((store) => (
                <Card key={store.id} className="bg-card/60 py-0 shadow-[0_8px_18px_rgba(0,0,0,0.25)] transition hover:-translate-y-0.5 hover:bg-card/75">
                  <CardContent className="px-0 py-4">
                    <div className="h-28 rounded-lg border border-border bg-background/60" />
                    <h3 className="mt-2.5 text-base font-semibold">{titleByLocale(store, locale)}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {store.price_avg} · {locationByLocale(store, locale)}
                    </p>
                    <p className="mt-2 line-clamp-3 text-xs text-muted-foreground">{summaryByLocale(store, locale)}</p>
                    <p className="mt-2 text-xs font-semibold text-secondary">★ {store.total_rating.toFixed(1)}</p>
                  </CardContent>
                </Card>
              ))}
        </div>

        <div className="mt-5 flex items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-lg"
            disabled={page <= 1}
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="rounded-lg border border-border bg-card/60 px-3 py-1.5 text-xs">
            {page} / {totalPages}
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-lg"
            disabled={page >= totalPages}
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>
  )
}
