'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  Activity,
  Bookmark,
  Clock3,
  DoorOpen,
  Flame,
  HeartHandshake,
  MapPin,
  Minus,
  Search,
  Sparkles,
  Star,
  Store,
  Tag,
  UtensilsCrossed,
  X,
} from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'

type OpenState = 'all' | 'open' | 'closed'
export type SpecialKey =
  | 'yatai'
  | 'tachinomi'
  | 'snack_bar'
  | 'hidden'
  | 'retro'

type StoreCard = {
  id: string
  name: { ko: string; ja: string; en: string }
  region: string
  area: string
  imageSeed: string
  openState: Exclude<OpenState, 'all'>
  openLabel: string
  todayHours: string
  lastOrder?: string | null
  categories: string[]
  crowd: { label: string; level: 1 | 2 | 3 | 4 | 5 }
  priceCategory: string
  storeCategory: string
  drinkCategory: string
  rating: number
  solo: number // 1-5
  talk: number // 1-5
  local: number // 1-5
  tags: string[]
  special: SpecialKey[]
  reason: string
}

type DiscoveryCardViewProps = {
  locale: AppLocale
  query: string
  onChangeQuery: (next: string) => void
  soloLevelEnabled: boolean
  onToggleSoloLevelEnabled: (next: boolean) => void
  soloLevel: number
  onChangeSoloLevel: (next: number) => void
  talkFreedomEnabled: boolean
  onToggleTalkFreedomEnabled: (next: boolean) => void
  talkFreedom: number
  onChangeTalkFreedom: (next: number) => void
  localVibeEnabled: boolean
  onToggleLocalVibeEnabled: (next: boolean) => void
  localVibe: number
  onChangeLocalVibe: (next: number) => void
  storeCategory: string
  onChangeStoreCategory: (next: string) => void
  drinkCategory: string
  onChangeDrinkCategory: (next: string) => void
  priceCategory: string
  onChangePriceCategory: (next: string) => void
  openState: OpenState
  onChangeOpenState: (next: OpenState) => void
  specials: SpecialKey[]
  onToggleSpecial: (key: SpecialKey) => void
  onResetFilters: () => void
  storeCategories: string[]
  drinkCategories: string[]
  priceCategories: string[]
}

const SPECIALS: Array<{
  key: SpecialKey | 'openNow' | 'solo' | 'dateTalk' | 'localBar'
  label: string
  icon: React.ComponentType<{ className?: string }>
  tone?: 'primary' | 'secondary'
}> = [
  { key: 'solo', label: '혼술', icon: UtensilsCrossed, tone: 'primary' },
  {
    key: 'dateTalk',
    label: '이성 대화',
    icon: HeartHandshake,
    tone: 'secondary',
  },
  { key: 'localBar', label: '로컬 술집', icon: Store },
  { key: 'yatai', label: '야타이', icon: Sparkles },
  { key: 'tachinomi', label: '타치노미', icon: Sparkles },
  { key: 'snack_bar', label: '스낵바', icon: Sparkles },
  { key: 'hidden', label: '숨은 술집', icon: Sparkles },
  { key: 'retro', label: '레트로', icon: Sparkles },
  { key: 'openNow', label: '지금 영업중', icon: Clock3, tone: 'primary' },
]

const DUMMY_STORES: StoreCard[] = [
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
  },
]

function t(locale: AppLocale, v: StoreCard['name']) {
  return v[locale] || v.ko || v.ja || v.en
}

function dummyImg(seed: string) {
  return `https://placehold.co/800x600/png?text=${encodeURIComponent(seed)}`
}

function crowdTone(level: 1 | 2 | 3 | 4 | 5) {
  if (level >= 5) return '붐빔'
  if (level === 4) return '조금 붐빔'
  if (level === 3) return '보통'
  if (level === 2) return '여유'
  return '매우 여유'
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

function LevelChips({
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
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        <button
          type="button"
          onClick={() => onToggle(!enabled)}
          className={[
            'h-7 rounded-lg border px-2 text-[11px] font-semibold transition',
            enabled
              ? 'border-primary/50 bg-primary/10 text-foreground hover:bg-primary/15'
              : 'border-border bg-card/40 text-muted-foreground hover:bg-card/55',
          ].join(' ')}
          aria-pressed={enabled}
        >
          {enabled ? '활성' : '해제'}
        </button>
      </div>

      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((lv) => {
          const active = enabled && value === lv
          return (
            <button
              key={lv}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (!enabled) onToggle(true)
                onChange(lv)
              }}
              className={[
                'h-8 flex-1 rounded-lg border text-[11px] font-semibold transition',
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card/40 text-foreground hover:bg-card/60',
              ].join(' ')}
            >
              {lv}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function SliderField({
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
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-border bg-card/40 px-2 py-0.5 text-[11px] font-semibold">
            {enabled ? value : '-'}
          </span>
          <button
            type="button"
            onClick={() => onToggle(!enabled)}
            className={[
              'h-7 rounded-lg border px-2 text-[11px] font-semibold transition',
              enabled
                ? 'border-primary/50 bg-primary/10 text-foreground hover:bg-primary/15'
                : 'border-border bg-card/40 text-muted-foreground hover:bg-card/55',
            ].join(' ')}
            aria-pressed={enabled}
          >
            {enabled ? '활성' : '해제'}
          </button>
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
      <div className="flex justify-between px-0.5 text-[10px] text-muted-foreground">
        <span>1</span>
        <span>2</span>
        <span>3</span>
        <span>4</span>
        <span>5</span>
      </div>
    </div>
  )
}

function buildHumanSummary(opts: {
  query: string
  soloLevelEnabled: boolean
  soloLevel: number
  talkFreedomEnabled: boolean
  talkFreedom: number
  localVibeEnabled: boolean
  localVibe: number
  openState: OpenState
  storeCategory: string
  drinkCategory: string
  priceCategory: string
  specials: SpecialKey[]
}) {
  const parts: string[] = []
  if (opts.query.trim()) parts.push(`"${opts.query.trim()}"`)
  if (opts.soloLevelEnabled) parts.push(`혼술 레벨 ${opts.soloLevel}+`)
  if (opts.talkFreedomEnabled) parts.push(`대화 레벨 ${opts.talkFreedom}+`)
  if (opts.localVibeEnabled) parts.push(`로컬 ${opts.localVibe}+`)
  if (opts.openState === 'open') parts.push('지금 영업중')
  if (opts.openState === 'closed') parts.push('영업 종료/휴무 포함')
  if (opts.storeCategory !== '전체') parts.push(opts.storeCategory)
  if (opts.drinkCategory !== '전체') parts.push(opts.drinkCategory)
  if (opts.priceCategory !== '전체') parts.push(opts.priceCategory)
  if (opts.specials.length)
    parts.push(opts.specials.map((s) => s.replaceAll('_', ' ')).join(' · '))
  return parts.length ? parts.join(' · ') : '전체 매장'
}

export function DiscoveryCardView(props: DiscoveryCardViewProps) {
  const {
    locale,
    query,
    onChangeQuery,
    soloLevelEnabled,
    onToggleSoloLevelEnabled,
    soloLevel,
    onChangeSoloLevel,
    talkFreedomEnabled,
    onToggleTalkFreedomEnabled,
    talkFreedom,
    onChangeTalkFreedom,
    localVibeEnabled,
    onToggleLocalVibeEnabled,
    localVibe,
    onChangeLocalVibe,
    storeCategory,
    onChangeStoreCategory,
    drinkCategory,
    onChangeDrinkCategory,
    priceCategory,
    onChangePriceCategory,
    openState,
    onChangeOpenState,
    specials,
    onToggleSpecial,
    onResetFilters,
    storeCategories,
    drinkCategories,
    priceCategories,
  } = props

  const [loading, setLoading] = React.useState(true)
  const [page, setPage] = React.useState(1)
  const [expandedId, setExpandedId] = React.useState<string | null>(null)
  const pageSize = 8

  React.useEffect(() => {
    setLoading(true)
    const id = window.setTimeout(() => setLoading(false), 520)
    return () => window.clearTimeout(id)
  }, [
    query,
    soloLevelEnabled,
    soloLevel,
    talkFreedomEnabled,
    talkFreedom,
    localVibeEnabled,
    localVibe,
    storeCategory,
    drinkCategory,
    priceCategory,
    openState,
    specials.join(','),
    page,
  ])

  React.useEffect(() => {
    setPage(1)
  }, [
    query,
    soloLevelEnabled,
    soloLevel,
    talkFreedomEnabled,
    talkFreedom,
    localVibeEnabled,
    localVibe,
    storeCategory,
    drinkCategory,
    priceCategory,
    openState,
    specials.join(','),
  ])

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    return DUMMY_STORES.filter((s) => {
      if (q) {
        const hay = [
          s.name.ko,
          s.name.ja,
          s.name.en,
          s.tags.join(' '),
          s.reason,
          s.region,
          s.area,
        ]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (storeCategory !== '전체' && s.storeCategory !== storeCategory)
        return false
      if (drinkCategory !== '전체' && s.drinkCategory !== drinkCategory)
        return false
      if (priceCategory !== '전체' && s.priceCategory !== priceCategory)
        return false
      if (openState !== 'all' && s.openState !== openState) return false
      if (soloLevelEnabled && s.solo < soloLevel) return false
      if (talkFreedomEnabled && s.talk < talkFreedom) return false
      if (localVibeEnabled && s.local < localVibe) return false
      if (specials.length && !specials.every((k) => s.special.includes(k)))
        return false
      return true
    })
  }, [
    query,
    storeCategory,
    drinkCategory,
    priceCategory,
    openState,
    soloLevelEnabled,
    soloLevel,
    talkFreedomEnabled,
    talkFreedom,
    localVibeEnabled,
    localVibe,
    specials,
  ])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const start = (page - 1) * pageSize
  const paged = filtered.slice(start, start + pageSize)
  const expanded = expandedId
    ? (filtered.find((s) => s.id === expandedId) ?? null)
    : null

  const summary = buildHumanSummary({
    query,
    soloLevelEnabled,
    soloLevel,
    talkFreedomEnabled,
    talkFreedom,
    localVibeEnabled,
    localVibe,
    openState,
    storeCategory,
    drinkCategory,
    priceCategory,
    specials,
  })

  return (
    <section className="absolute inset-0 z-10 overflow-y-auto pt-16 pb-10">
      <div className="mx-auto w-full max-w-[1200px] px-4 md:px-6">
        <div className="mb-4 flex flex-col gap-3">
          <div className="max-w-3xl">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              오늘은 어떤 술자리를 찾나요?
            </h1>
            <p className="mt-2 text-sm text-muted-foreground md:text-base">
              목적과 분위기를 먼저 고르면, 취향에 맞는 이자카야가 더 빠르게
              보여요.
            </p>
          </div>

          <Card className="bg-card/55 py-0 shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
            <CardContent className="p-4 md:p-5">
              <div className="grid gap-3 md:grid-cols-[1fr_220px] md:items-center">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => onChangeQuery(e.currentTarget.value)}
                    placeholder="매장명 · 분위기 · 태그 · 설명"
                    className="h-10 pl-8 text-sm"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 md:justify-end">
                  <Badge variant="outline" className="bg-background/40">
                    <Tag className="h-3.5 w-3.5 text-secondary" />
                    {summary}
                  </Badge>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-xl bg-card/35 px-3 text-xs"
                    onClick={onResetFilters}
                  >
                    초기화
                  </Button>
                </div>
              </div>

              <Separator className="my-4 opacity-60" />

              <div className="grid gap-4">
                <div className="grid gap-2">
                  <p className="text-xs font-semibold text-muted-foreground">
                    핵심 목적
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SPECIALS.map((s) => {
                      const Icon = s.icon
                      const active =
                        s.key === 'openNow'
                          ? openState === 'open'
                          : s.key === 'solo'
                            ? soloLevelEnabled
                            : s.key === 'dateTalk'
                              ? talkFreedomEnabled
                              : s.key === 'localBar'
                                ? localVibeEnabled
                                : specials.includes(s.key as SpecialKey)
                      return (
                        <button
                          key={s.key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            if (s.key === 'openNow') {
                              onChangeOpenState(
                                openState === 'open' ? 'all' : 'open',
                              )
                              return
                            }
                            if (s.key === 'solo') {
                              onToggleSoloLevelEnabled(!soloLevelEnabled)
                              return
                            }
                            if (s.key === 'dateTalk') {
                              onToggleTalkFreedomEnabled(!talkFreedomEnabled)
                              return
                            }
                            if (s.key === 'localBar') {
                              onToggleLocalVibeEnabled(!localVibeEnabled)
                              return
                            }
                            onToggleSpecial(s.key as SpecialKey)
                          }}
                          className={cn(
                            'inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition',
                            active
                              ? 'border-primary bg-primary text-primary-foreground shadow-[0_0_0_1px_var(--color-primary)]'
                              : 'border-border bg-background/25 text-foreground hover:bg-card/55',
                          )}
                        >
                          <Icon className="h-4 w-4" />
                          {s.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <LevelChips
                    label="혼술 레벨"
                    enabled={soloLevelEnabled}
                    value={soloLevel}
                    onToggle={onToggleSoloLevelEnabled}
                    onChange={onChangeSoloLevel}
                  />
                  <SliderField
                    label="대화 레벨"
                    enabled={talkFreedomEnabled}
                    value={talkFreedom}
                    onToggle={onToggleTalkFreedomEnabled}
                    onChange={onChangeTalkFreedom}
                  />
                  <SliderField
                    label="로컬 지향"
                    enabled={localVibeEnabled}
                    value={localVibe}
                    onToggle={onToggleLocalVibeEnabled}
                    onChange={onChangeLocalVibe}
                  />
                </div>

                <div className="grid gap-3 md:grid-cols-4">
                  <Select
                    value={storeCategory}
                    onValueChange={onChangeStoreCategory}
                  >
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="매장 카테고리" />
                    </SelectTrigger>
                    <SelectContent>
                      {storeCategories.map((o) => (
                        <SelectItem key={o} value={o}>
                          {o}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={drinkCategory}
                    onValueChange={onChangeDrinkCategory}
                  >
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="술 종류" />
                    </SelectTrigger>
                    <SelectContent>
                      {drinkCategories.map((o) => (
                        <SelectItem key={o} value={o}>
                          {o}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={priceCategory}
                    onValueChange={onChangePriceCategory}
                  >
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="가격대" />
                    </SelectTrigger>
                    <SelectContent>
                      {priceCategories.map((o) => (
                        <SelectItem key={o} value={o}>
                          {o}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={openState}
                    onValueChange={(v) => onChangeOpenState(v as OpenState)}
                  >
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="영업 상태" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">전체</SelectItem>
                      <SelectItem value="open">영업중</SelectItem>
                      <SelectItem value="closed">영업종료/휴무</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator className="my-4 opacity-60" />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">
                    <Store className="h-3.5 w-3.5" />
                    결과 {filtered.length}곳
                  </Badge>
                  <p className="text-sm text-muted-foreground">
                    조건을 바꾸면 자동으로 반영돼요.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          {loading
            ? Array.from({ length: 8 }).map((_, idx) => (
                <Card key={`sk-${idx}`} className="bg-card/50 py-0">
                  <CardContent className="p-4">
                    <div className="aspect-4/3 w-full rounded-xl border border-border bg-background/25" />
                    <div className="mt-3 h-4 w-2/3 rounded bg-muted/35" />
                    <div className="mt-2 h-3 w-1/2 rounded bg-muted/25" />
                    <div className="mt-3 h-10 w-full rounded bg-muted/20" />
                  </CardContent>
                </Card>
              ))
            : paged.map((store) => (
                <Card
                  key={store.id}
                  className="bg-card/60 py-0 shadow-[0_8px_18px_rgba(0,0,0,0.25)] transition hover:-translate-y-0.5 hover:bg-card/75"
                >
                  <CardContent className="p-2">
                    <div className="relative overflow-hidden rounded-xl border border-border bg-background/25">
                      <img
                        src={dummyImg(store.imageSeed)}
                        alt={t(locale, store.name)}
                        className="aspect-4/2 w-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute left-2 top-2 flex items-center gap-1.5">
                        <Badge
                          variant={
                            store.openState === 'open' ? 'default' : 'outline'
                          }
                          className="bg-card/60"
                        >
                          <Clock3 className="h-3.5 w-3.5" />
                          {store.openLabel}
                        </Badge>
                      </div>
                      <button
                        type="button"
                        className="absolute right-2 top-2 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card/70 text-foreground transition hover:bg-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
                        aria-label="찜"
                      >
                        <Bookmark className="h-4 w-4 text-secondary" />
                      </button>
                    </div>

                    <div className="mt-3 min-w-0">
                      <h3 className="truncate text-base font-semibold">
                        {t(locale, store.name)}
                      </h3>
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5 text-secondary" />
                        {store.region} · {store.area}
                        <span className="mx-1 text-muted-foreground/60">·</span>
                        {store.priceCategory}
                      </p>
                    </div>

                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <SummaryLine
                        label="평점"
                        value={
                          <span className="inline-flex items-center gap-1">
                            <Star className="h-4 w-4 text-secondary" />
                            {store.rating.toFixed(1)}
                          </span>
                        }
                      />
                      <SummaryLine label="혼술" value={`LV.${store.solo}`} />
                      <SummaryLine label="대화" value={`LV.${store.talk}`} />
                      <SummaryLine label="로컬" value={`LV.${store.local}`} />
                    </div>

                    <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">
                      {store.reason}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {store.tags.slice(0, 5).map((tag) => (
                        <Badge
                          key={tag}
                          variant="outline"
                          className="bg-background/25"
                        >
                          {tag}
                        </Badge>
                      ))}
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
            onClick={() => setPage((p) => Math.max(1, p - 1))}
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
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            다음
          </Button>
        </div>

        {!loading && filtered.length === 0 ? (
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
                  onClick={() => onChangeOpenState('open')}
                >
                  영업중만 보기
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>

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
                  <div className="rounded-2xl border border-border bg-background/20 p-3">
                    <img
                      src={dummyImg(expanded.imageSeed)}
                      alt={t(locale, expanded.name)}
                      className="aspect-[16/10] w-full rounded-xl object-cover"
                      loading="lazy"
                    />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Badge className="border border-primary/25 bg-primary/12 text-foreground">
                        <DoorOpen className="h-3.5 w-3.5" />
                        {expanded.openLabel}
                      </Badge>
                      <Badge variant="secondary">
                        <Star className="h-3.5 w-3.5" />
                        {expanded.rating.toFixed(1)}
                      </Badge>
                      <Badge variant="outline" className="bg-background/25">
                        <Clock3 className="h-3.5 w-3.5 text-secondary" />
                        오늘 {expanded.todayHours}
                      </Badge>
                      {expanded.lastOrder ? (
                        <Badge variant="outline" className="bg-background/25">
                          <Minus className="h-3.5 w-3.5 text-secondary" />
                          라스트오더 {expanded.lastOrder}
                        </Badge>
                      ) : null}
                    </div>

                    <p className="mt-4 text-sm text-muted-foreground">
                      {expanded.reason}
                    </p>
                  </div>

                  <div className="grid gap-3">
                    <div className="rounded-2xl border border-border bg-background/20 p-4">
                      <div className="flex items-center gap-2">
                        <Activity className="h-4 w-4 text-primary" />
                        <p className="text-sm font-semibold">영업 정보</p>
                      </div>
                      <div className="mt-3 grid gap-2">
                        <SummaryLine
                          label="영업 상태"
                          value={expanded.openLabel}
                        />
                        <SummaryLine
                          label="오늘 영업시간"
                          value={expanded.todayHours}
                        />
                        <SummaryLine
                          label="혼잡 시간대"
                          value={`지금 ${expanded.crowd.label || crowdTone(expanded.crowd.level)} (LV.${expanded.crowd.level})`}
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-border bg-background/20 p-4">
                      <div className="flex items-center gap-2">
                        <Flame className="h-4 w-4 text-primary" />
                        <p className="text-sm font-semibold">카테고리</p>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {expanded.categories.map((c) => (
                          <Badge
                            key={c}
                            variant="outline"
                            className="bg-background/25"
                          >
                            {c}
                          </Badge>
                        ))}
                      </div>
                      <Separator className="my-4 opacity-60" />
                      <div className="grid gap-2">
                        <SummaryLine
                          label="매장 타입"
                          value={expanded.storeCategory}
                        />
                        <SummaryLine
                          label="술 타입"
                          value={expanded.drinkCategory}
                        />
                        <SummaryLine
                          label="가격대"
                          value={expanded.priceCategory}
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-border bg-background/20 p-4">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-primary" />
                        <p className="text-sm font-semibold">취향 점수</p>
                      </div>
                      <div className="mt-3 grid gap-2">
                        <SummaryLine
                          label="혼술"
                          value={`LV.${expanded.solo}`}
                        />
                        <SummaryLine
                          label="대화"
                          value={`LV.${expanded.talk}`}
                        />
                        <SummaryLine
                          label="로컬"
                          value={`LV.${expanded.local}`}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-10 flex-1 rounded-xl bg-card/35 text-xs"
                        onClick={() => setExpandedId(null)}
                      >
                        닫기
                      </Button>
                      <Button
                        type="button"
                        className="h-10 flex-1 rounded-xl text-xs"
                        asChild
                      >
                        <Link href={`/store/${expanded.id}`}>
                          상세 페이지로
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
