'use client'

import type { ComponentType } from 'react'
import { Clock3, Search, Sparkles, Tag } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import {
  DEFAULT_PRICE_RANGE,
  PRICE_RANGE_MAX,
  SPECIAL_FILTERS,
  getPriceLabelFromRange,
  getSpecialFilterLabel,
  type OpenState,
  type PriceRange,
  type SpecialKey,
} from '@/components/organisms/discovery-filter-data'
import { useMainContext } from '@/context/MainContext'

export type DiscoveryFilterPanelVariant = 'card' | 'sidebar'

type Props = {
  variant: DiscoveryFilterPanelVariant
}

const SORT_OPTIONS = [
  { value: 'latest', label: '최신순' },
  { value: 'match', label: '매칭순' },
  { value: 'popular', label: '인기순' },
] as const

const SPECIAL_BUTTONS: Array<{
  key: SpecialKey | 'openNow'
  label: string
  icon: ComponentType<{ className?: string }>
}> = [
  ...SPECIAL_FILTERS.map((item) => ({
    key: item.key,
    label: item.label,
    icon: Sparkles,
  })),
  { key: 'openNow', label: '지금 영업중', icon: Clock3 },
]

function wrapperClass(variant: DiscoveryFilterPanelVariant) {
  return variant === 'card'
    ? 'bg-card/55 py-0'
    : 'border border-stone-200/80 bg-white/55 shadow-none'
}

function contentClass(variant: DiscoveryFilterPanelVariant) {
  return variant === 'card' ? 'p-4 md:p-5' : 'p-3'
}

function inputClass(variant: DiscoveryFilterPanelVariant) {
  return variant === 'card'
    ? 'h-10 pl-8 text-sm'
    : 'h-8 border-stone-200 bg-white pl-8 text-xs text-stone-800 placeholder:text-stone-400'
}

function selectTriggerClass(variant: DiscoveryFilterPanelVariant) {
  return variant === 'card' ? 'h-10 text-sm' : 'h-8 text-xs'
}

function toggleClass(variant: DiscoveryFilterPanelVariant, active: boolean) {
  return cn(
    'inline-flex items-center gap-1.5 border font-semibold transition',
    variant === 'card'
      ? 'h-9 rounded-xl px-3 text-xs'
      : 'h-8 rounded-lg px-2 text-[11px]',
    active
      ? 'border-primary bg-primary text-primary-foreground shadow-[0_0_0_1px_var(--color-primary)]'
      : 'border-stone-200 bg-white/70 text-stone-800 hover:bg-stone-50',
  )
}

function buttonClass(variant: DiscoveryFilterPanelVariant) {
  return variant === 'card'
    ? 'h-10 rounded-xl px-4 text-xs'
    : 'h-8 rounded-lg px-2 text-[11px]'
}

function badgeClass(variant: DiscoveryFilterPanelVariant) {
  return variant === 'card'
    ? 'bg-background/40 py-1'
    : 'bg-white/70 py-1 text-[11px]'
}

function titleClass(variant: DiscoveryFilterPanelVariant) {
  return variant === 'card'
    ? 'text-sm font-semibold text-muted-foreground'
    : 'text-[11px] font-semibold tracking-wide text-muted-foreground uppercase'
}

function priceToneClass(variant: DiscoveryFilterPanelVariant) {
  return variant === 'card'
    ? 'flex items-center justify-between text-[11px] text-muted-foreground'
    : 'flex items-center justify-between text-[11px] text-stone-500'
}

function summaryLabel(opts: {
  query: string
  openState: OpenState
  specials: string[]
  priceCategory: string
}) {
  const parts: string[] = []
  if (opts.query.trim()) parts.push(`"${opts.query.trim()}"`)
  if (opts.openState === 'open') parts.push('지금 영업중')
  if (opts.openState === 'closed') parts.push('영업 종료/휴무 포함')
  if (opts.priceCategory !== '전체') parts.push(opts.priceCategory)
  if (opts.specials.length) {
    parts.push(opts.specials.map((s) => getSpecialFilterLabel(s)).join(' · '))
  }
  return parts.length ? parts.join(' · ') : '전체 매장'
}

function ToggleButton({
  active,
  label,
  icon: Icon,
  onClick,
  variant,
}: {
  active: boolean
  label: string
  icon: ComponentType<{ className?: string }>
  onClick: () => void
  variant: DiscoveryFilterPanelVariant
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={toggleClass(variant, active)}
    >
      <Icon className={variant === 'card' ? 'h-4 w-4' : 'h-3 w-3'} />
      {label}
    </button>
  )
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: string[]
  onChange: (next: string) => void
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-8 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  )
}

export function DiscoveryFilterPanel({ variant }: Props) {
  const {
    draftQuery,
    setDraftQuery,
    draftSort,
    setDraftSort,
    draftStoreCategory,
    setDraftStoreCategory,
    draftDrinkCategory,
    setDraftDrinkCategory,
    draftPriceMin,
    draftPriceMax,
    setDraftPriceRange,
    draftOpenState,
    setDraftOpenState,
    draftSpecials,
    setDraftSpecials,
    applyFilters,
    resetFilters,
  } = useMainContext()

  const priceRange: PriceRange = [
    draftPriceMin ?? DEFAULT_PRICE_RANGE[0],
    draftPriceMax ?? PRICE_RANGE_MAX,
  ]
  const priceLabel = getPriceLabelFromRange(priceRange)
  const summary = summaryLabel({
    query: draftQuery,
    openState: draftOpenState,
    specials: draftSpecials,
    priceCategory: priceLabel,
  })

  return (
    <div className={wrapperClass(variant)}>
      <div className={contentClass(variant)}>
        <div className={variant === 'card' ? 'grid gap-3' : 'grid gap-2'}>
          <div
            className={
              variant === 'card'
                ? 'grid gap-2 md:grid-cols-[minmax(0,1fr)_140px_320px] md:items-center'
                : 'grid gap-2'
            }
          >
            <div className="relative">
              <Search
                className={cn(
                  'pointer-events-none absolute top-1/2 left-3 -translate-y-1/2',
                  variant === 'card'
                    ? 'h-3.5 w-3.5 text-muted-foreground'
                    : 'h-3.5 w-3.5 text-stone-400',
                )}
              />
              <Input
                value={draftQuery}
                onChange={(event) => setDraftQuery(event.currentTarget.value)}
                placeholder="매장명 · 분위기 · 태그 · 설명"
                className={inputClass(variant)}
              />
            </div>

            <Select value={draftSort} onValueChange={setDraftSort}>
              <SelectTrigger className={selectTriggerClass(variant)}>
                <SelectValue placeholder="정렬" />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Badge variant="outline" className={badgeClass(variant)}>
            <Tag className="mr-1 h-3.5 w-3.5 text-secondary" />
            {summary}
          </Badge>

          <Separator className="opacity-60" />

          <div className="grid gap-2">
            <p className={titleClass(variant)}>목적에 맞게 필터링하기</p>
            <div className="flex flex-wrap gap-2">
              {SPECIAL_BUTTONS.map((item) => {
                const active =
                  item.key === 'openNow'
                    ? draftOpenState === 'open'
                    : draftSpecials.includes(item.key)
                return (
                  <ToggleButton
                    key={item.key}
                    variant={variant}
                    label={item.label}
                    icon={item.icon}
                    active={active}
                    onClick={() => {
                      if (item.key === 'openNow') {
                        setDraftOpenState(
                          draftOpenState === 'open' ? 'all' : 'open',
                        )
                        return
                      }
                      setDraftSpecials(
                        draftSpecials.includes(item.key)
                          ? draftSpecials.filter((v) => v !== item.key)
                          : [...draftSpecials, item.key],
                      )
                    }}
                  />
                )
              })}
            </div>
          </div>

          <div
            className={
              variant === 'card'
                ? 'grid grid-cols-3'
                : 'grid gap-2 rounded-2xl bg-stone-50 p-3'
            }
          >
            <div
              className={
                variant === 'card'
                  ? 'grid gap-2 rounded-2xl bg-background/35 p-3 md:grid-cols-[1fr_auto] md:items-center'
                  : 'grid gap-2'
              }
            >
              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className={titleClass(variant)}>가격대 범위</span>
                  <Badge
                    variant={variant === 'card' ? 'default' : 'secondary'}
                    className={
                      variant === 'card'
                        ? 'bg-card/60 px-2.5 py-1 text-[11px]'
                        : 'px-2 py-1 text-[11px]'
                    }
                  >
                    {priceLabel}
                  </Badge>
                </div>
                <Slider
                  value={priceRange}
                  min={0}
                  max={PRICE_RANGE_MAX}
                  step={1000}
                  onValueChange={(next) => {
                    const normalized: PriceRange = [
                      Math.min(next[0] ?? 0, next[1] ?? PRICE_RANGE_MAX),
                      Math.max(next[0] ?? 0, next[1] ?? PRICE_RANGE_MAX),
                    ]
                    setDraftPriceRange(normalized)
                  }}
                  className="py-1"
                />
                <div className={priceToneClass(variant)}>
                  <span>0엔</span>
                  <span>3만엔 이상</span>
                </div>
              </div>
            </div>
          </div>
          <div
            className={
              variant === 'card'
                ? 'flex items-center justify-between gap-2 md:justify-end'
                : 'flex gap-1.5 mt-2'
            }
          >
            <Button
              type="button"
              variant="outline"
              className={cn(
                'bg-card/35',
                buttonClass(variant),
                variant === 'sidebar' &&
                  'flex-1 border-stone-200 bg-white text-stone-700 hover:bg-stone-50',
              )}
              onClick={resetFilters}
            >
              초기화
            </Button>
            <Button
              type="button"
              className={cn(
                buttonClass(variant),
                variant === 'sidebar' &&
                  'flex-1 bg-stone-900 text-white hover:bg-stone-800',
              )}
              onClick={applyFilters}
            >
              검색
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
