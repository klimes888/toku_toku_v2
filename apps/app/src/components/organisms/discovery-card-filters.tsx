'use client'

import * as React from 'react'
import { Clock3, Search, Sparkles, Tag } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  PRICE_RANGE_MAX,
  SPECIAL_FILTERS,
  getPriceLabelFromRange,
  getSpecialFilterLabel,
  type OpenState,
  type PriceRange,
} from '@/components/organisms/discovery-filter-data'

export type DiscoveryCardFiltersDraft = {
  query: string
  sort: string
  storeCategory: string
  drinkCategory: string
  priceCategory: string
  priceMin: number | null
  priceMax: number | null
  openState: OpenState
  specials: string[]
}

type Props = {
  draft: DiscoveryCardFiltersDraft
  onChange: (next: DiscoveryCardFiltersDraft) => void
  onApply: (nextPriceRange: PriceRange) => void
  onReset: () => void
}

const SPECIALS: Array<{
  key: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  tone?: 'primary' | 'secondary'
}> = [
  ...SPECIAL_FILTERS.map((item) => ({
    key: item.key,
    label: item.label,
    icon: Sparkles,
  })),
  { key: 'openNow', label: '지금 영업중', icon: Clock3, tone: 'primary' },
]

const SORT_OPTIONS = [
  { value: 'latest', label: '최신순' },
  { value: 'match', label: '매칭순' },
  { value: 'popular', label: '인기순' },
] as const

function buildHumanSummary(opts: DiscoveryCardFiltersDraft) {
  const parts: string[] = []
  if (opts.query.trim()) parts.push(`"${opts.query.trim()}"`)
  if (opts.openState === 'open') parts.push('지금 영업중')
  if (opts.openState === 'closed') parts.push('영업 종료/휴무 포함')
  if (opts.storeCategory !== '전체') parts.push(opts.storeCategory)
  if (opts.drinkCategory !== '전체') parts.push(opts.drinkCategory)
  if (opts.priceCategory !== '전체') parts.push(opts.priceCategory)
  if (opts.specials.length)
    parts.push(opts.specials.map((s) => getSpecialFilterLabel(s)).join(' · '))
  return parts.length ? parts.join(' · ') : '전체 매장'
}

export function DiscoveryCardFilters({
  draft,
  onChange,
  onApply,
  onReset,
}: Props) {
  const [priceRange, setPriceRange] = React.useState<PriceRange>(() => [
    draft.priceMin ?? 0,
    draft.priceMax ?? PRICE_RANGE_MAX,
  ])

  React.useEffect(() => {
    setPriceRange([draft.priceMin ?? 0, draft.priceMax ?? PRICE_RANGE_MAX])
  }, [draft.priceMin, draft.priceMax])

  const summary = buildHumanSummary(draft)
  const priceLabel = getPriceLabelFromRange(priceRange)

  return (
    <Card className="bg-card/55 py-0 shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
      <CardContent className="p-4 md:p-5">
        <div className="flex flex-col gap-2">
          <form
            className="grid gap-2 md:grid-cols-[minmax(0,1fr)_140px_320px] md:items-center"
            onSubmit={(e) => {
              e.preventDefault()
              onApply(priceRange)
            }}
          >
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={draft.query}
                onChange={(e) =>
                  onChange({ ...draft, query: e.currentTarget.value })
                }
                placeholder="매장명 · 분위기 · 태그 · 설명"
                className="h-10 pl-8 text-sm"
              />
            </div>

            <Select
              value={draft.sort}
              onValueChange={(value) => onChange({ ...draft, sort: value })}
            >
              <SelectTrigger className="h-10 text-sm">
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

            <div className="flex items-center justify-between gap-2 md:justify-end">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-xl bg-card/35 px-3 text-xs"
                onClick={onReset}
              >
                초기화
              </Button>
              <Button type="submit" className="h-10 rounded-xl px-4 text-xs">
                검색
              </Button>
            </div>
          </form>
          <span className="">
            <Badge variant="outline" className="bg-background/40 py-1">
              <Tag className="h-3.5 w-3.5 text-secondary mr-1" />
              {summary}
            </Badge>
          </span>
        </div>
        <Separator className="my-4 opacity-60" />

        <div className="grid gap-3">
          <div className="grid gap-2">
            <p className="text-sm font-semibold text-muted-foreground">
              목적에 맞게 필터링하기
            </p>
            <div className="flex flex-wrap gap-2">
              {SPECIALS.map((s) => {
                const Icon = s.icon
                const active =
                  s.key === 'openNow'
                    ? draft.openState === 'open'
                    : draft.specials.includes(s.key)
                return (
                  <button
                    key={s.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      if (s.key === 'openNow') {
                        onChange({
                          ...draft,
                          openState:
                            draft.openState === 'open' ? 'all' : 'open',
                        })
                        return
                      }
                      const key = s.key
                      onChange({
                        ...draft,
                        specials: draft.specials.includes(key)
                          ? draft.specials.filter((v) => v !== key)
                          : [...draft.specials, key],
                      })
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

          <div className="grid grid-cols-3">
            <div className="grid gap-2 rounded-2xl  bg-background/35 p-3 md:grid-cols-[1fr_auto] md:items-center">
              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">
                    가격대 범위
                  </span>
                  <Badge
                    variant="default"
                    className="bg-card/60 px-2.5 py-1 text-[11px]"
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
                    setPriceRange(normalized)
                  }}
                  className="py-1"
                />
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>0엔</span>
                  <span>3만엔 이상</span>
                </div>
              </div>
              {/* <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-xl bg-card/35 px-3 text-xs"
              onClick={() => {
                const next: PriceRange = [0, PRICE_RANGE_MAX]
                setPriceRange(next)
                onChange({
                  ...draft,
                  priceCategory: getPriceLabelFromRange(next),
                  priceMin: next[0],
                  priceMax: next[1],
                })
              }}
            >
              전체
            </Button>
              </div> */}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
