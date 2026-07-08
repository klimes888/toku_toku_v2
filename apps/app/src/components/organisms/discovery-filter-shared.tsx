'use client'

import type { ComponentType } from 'react'
import { Clock3, Search, Sparkles, Tag } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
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
  findLocationPath,
  PRICE_RANGE_MAX,
  SPECIAL_FILTERS,
  getLocationFilterLabel,
  getPriceLabelFromRange,
  getSpecialFilterLabel,
  type LocationFilterOption,
  type OpenState,
  type PriceRange,
  type SpecialKey,
} from '@/components/organisms/discovery-filter-data'

export type DiscoveryFilterVariant = 'card' | 'sidebar'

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

export function DiscoverySearchField({
  variant,
  value,
  onChange,
}: {
  variant: DiscoveryFilterVariant
  value: string
  onChange: (value: string) => void
}) {
  return (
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
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        placeholder="매장명 · 분위기 · 태그 · 설명"
        className={
          variant === 'card'
            ? 'h-10 pl-8 text-sm'
            : 'h-8 border-stone-200 bg-white pl-8 text-xs text-stone-800 placeholder:text-stone-400'
        }
      />
    </div>
  )
}

export function DiscoverySortSelect({
  variant,
  value,
  onChange,
}: {
  variant: DiscoveryFilterVariant
  value: string
  onChange: (value: string) => void
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        className={variant === 'card' ? 'h-10 text-sm' : 'h-8 text-xs'}
      >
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
  )
}

export function DiscoveryActionButtons({
  variant,
  onReset,
  onApply,
}: {
  variant: DiscoveryFilterVariant
  onReset: () => void
  onApply: () => void
}) {
  const base =
    variant === 'card'
      ? 'h-10 rounded-xl px-4 text-xs'
      : 'h-8 rounded-lg px-2 text-[11px]'
  return (
    <div
      className={
        variant === 'card'
          ? 'flex items-center justify-between gap-2 md:justify-end'
          : 'flex gap-1.5'
      }
    >
      <Button
        type="button"
        variant="outline"
        className={cn(
          'bg-card/35',
          base,
          variant === 'sidebar' &&
            'flex-1 border-stone-200 bg-white text-stone-700 hover:bg-stone-50',
        )}
        onClick={onReset}
      >
        초기화
      </Button>
      <Button
        type="button"
        className={cn(
          base,
          variant === 'sidebar' &&
            'flex-1 bg-stone-900 text-white hover:bg-stone-800',
        )}
        onClick={onApply}
      >
        검색
      </Button>
    </div>
  )
}

export function DiscoverySummaryBadge({
  locationOptions = [],
  variant,
  locationCategory,
  query,
  openState,
  specials,
  priceCategory,
}: {
  locationOptions?: LocationFilterOption[]
  variant: DiscoveryFilterVariant
  locationCategory?: string
  query: string
  openState: OpenState
  specials: string[]
  priceCategory: string
}) {
  const parts: string[] = []
  if (query.trim()) parts.push(`"${query.trim()}"`)
  if (locationCategory && locationCategory !== '전체') {
    parts.push(getLocationFilterLabel(locationOptions, locationCategory))
  }
  if (openState === 'open') parts.push('지금 영업중')
  if (openState === 'closed') parts.push('영업 종료/휴무 포함')
  if (priceCategory !== '전체') parts.push(priceCategory)
  if (specials.length) {
    parts.push(specials.map((s) => getSpecialFilterLabel(s)).join(' · '))
  }
  const summary = parts.length ? parts.join(' · ') : '전체 매장'

  return (
    <Badge
      variant="outline"
      className={
        variant === 'card'
          ? 'bg-background/40 py-1'
          : 'bg-white/70 py-1 text-[11px]'
      }
    >
      <Tag className="mr-1 h-3.5 w-3.5 text-secondary" />
      {summary}
    </Badge>
  )
}

export function DiscoveryLocationButtons({
  current,
  isLoading = false,
  onChange,
  options,
  variant,
}: {
  current: string
  isLoading?: boolean
  onChange: (value: string) => void
  options: LocationFilterOption[]
  variant: DiscoveryFilterVariant
}) {
  const selectedPath = findLocationPath(options, current)
  const selectedKeys = new Set(selectedPath.map((item) => item.key))
  const rows = [
    options,
    ...selectedPath
      .filter((item) => (item.children?.length ?? 0) > 0)
      .map((item) => item.children ?? []),
  ]

  const renderButton = ({
    active,
    description,
    disabled,
    key,
    label,
  }: {
    active: boolean
    description?: string
    disabled?: boolean
    key: string
    label: string
  }) => (
    <button
      key={key}
      type="button"
      disabled={disabled}
      aria-pressed={active}
      onClick={() => onChange(key)}
      className={cn(
        'inline-flex items-center gap-1.5 border font-semibold transition',
        variant === 'card'
          ? 'h-9 rounded-xl px-3 text-xs'
          : 'h-8 rounded-lg px-2 text-[11px]',
        disabled
          ? 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400'
          : active
            ? 'border-primary bg-primary text-primary-foreground shadow-[0_0_0_1px_var(--color-primary)]'
            : 'border-stone-200 bg-white/70 text-stone-800 hover:bg-stone-50',
      )}
    >
      <span>{label}</span>
      {disabled && description ? (
        <span className="text-[10px] uppercase tracking-wide opacity-80">
          {description}
        </span>
      ) : null}
    </button>
  )

  if (isLoading) {
    return (
      <div className="space-y-2 min-h-[112px]">
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 w-14 rounded-xl" />
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-20 rounded-xl" />
          <Skeleton className="h-9 w-24 rounded-xl" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 w-20 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-16 rounded-xl" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 w-[72px] rounded-xl" />
          <Skeleton className="h-9 w-[88px] rounded-xl" />
          <Skeleton className="h-9 w-[104px] rounded-xl" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-2 min-h-[112px]">
      <div className="flex flex-wrap gap-2">
        {renderButton({
          active: current === '전체',
          key: '전체',
          label: '전체',
        })}
        {rows[0]?.map((item) =>
          renderButton({
            active: selectedKeys.has(item.key),
            description: item.description,
            disabled: item.isActive === false,
            key: item.key,
            label: item.label,
          }),
        )}
      </div>
      {rows.slice(1).map((items, index) => (
        <div key={`location-row-${index}`} className="flex flex-wrap gap-2">
          {items.map((item) =>
            renderButton({
              active: current === item.key || selectedKeys.has(item.key),
              description: item.description,
              disabled: item.isActive === false,
              key: item.key,
              label: item.label,
            }),
          )}
        </div>
      ))}
    </div>
  )
}

export function DiscoverySpecialButtons({
  variant,
  openState,
  specials,
  onToggleOpen,
  onToggleSpecial,
}: {
  variant: DiscoveryFilterVariant
  openState: OpenState
  specials: SpecialKey[]
  onToggleOpen: () => void
  onToggleSpecial: (key: SpecialKey) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {SPECIAL_BUTTONS.map((item) => {
        const active =
          item.key === 'openNow'
            ? openState === 'open'
            : specials.includes(item.key)
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={active}
            onClick={() => {
              if (item.key === 'openNow') {
                onToggleOpen()
                return
              }
              onToggleSpecial(item.key)
            }}
            className={cn(
              'inline-flex items-center gap-1.5 border font-semibold transition',
              variant === 'card'
                ? 'h-9 rounded-xl px-3 text-xs'
                : 'h-8 rounded-lg px-2 text-[11px]',
              active
                ? 'border-primary bg-primary text-primary-foreground shadow-[0_0_0_1px_var(--color-primary)]'
                : 'border-stone-200 bg-white/70 text-stone-800 hover:bg-stone-50',
            )}
          >
            {item.key === 'openNow' ? (
              <Clock3 className={variant === 'card' ? 'h-4 w-4' : 'h-3 w-3'} />
            ) : (
              <Sparkles
                className={variant === 'card' ? 'h-4 w-4' : 'h-3 w-3'}
              />
            )}
            {item.label}
          </button>
        )
      })}
    </div>
  )
}

export function DiscoveryPriceRange({
  variant,
  value,
  onChange,
}: {
  variant: DiscoveryFilterVariant
  value: PriceRange
  onChange: (next: PriceRange) => void
}) {
  const priceLabel = getPriceLabelFromRange(value)
  return (
    <div
      className={
        variant === 'card'
          ? 'grid gap-2 rounded-2xl bg-background/35 p-3'
          : 'grid gap-2 rounded-2xl bg-stone-50 p-3'
      }
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={
            variant === 'card'
              ? 'text-xs font-semibold text-muted-foreground'
              : 'text-xs font-semibold text-stone-700'
          }
        >
          가격대 범위
        </span>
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
        value={value}
        min={0}
        max={PRICE_RANGE_MAX}
        step={1000}
        onValueChange={(next) => {
          const normalized: PriceRange = [
            Math.min(next[0] ?? 0, next[1] ?? PRICE_RANGE_MAX),
            Math.max(next[0] ?? 0, next[1] ?? PRICE_RANGE_MAX),
          ]
          onChange(normalized)
        }}
        className="py-1"
      />
      <div
        className={
          variant === 'card'
            ? 'flex items-center justify-between text-[11px] text-muted-foreground'
            : 'flex items-center justify-between text-[11px] text-stone-500'
        }
      >
        <span>0엔</span>
        <span>3만엔 이상</span>
      </div>
    </div>
  )
}

export function DiscoveryFilterSectionTitle({
  variant,
  children,
}: {
  variant: DiscoveryFilterVariant
  children: React.ReactNode
}) {
  return (
    <p
      className={
        variant === 'card'
          ? 'text-sm font-semibold text-muted-foreground'
          : 'text-[11px] font-semibold tracking-wide text-muted-foreground uppercase'
      }
    >
      {children}
    </p>
  )
}

export function DiscoveryFilterSeparator() {
  return <Separator className="opacity-60" />
}

export function DiscoveryPriceRangeValue({
  variant,
  value,
}: {
  variant: DiscoveryFilterVariant
  value: PriceRange
}) {
  return <>{getPriceLabelFromRange(value)}</>
}

export function DiscoveryDefaultPriceRange() {
  return DEFAULT_PRICE_RANGE
}
