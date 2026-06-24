'use client'

import * as React from 'react'
import { Clock3, Search, Sparkles, Tag } from 'lucide-react'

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
import {
  PRICE_CATEGORIES,
  SPECIAL_FILTERS,
  getSpecialFilterLabel,
  type OpenState,
} from '@/components/organisms/discovery-filter-data'

export type DiscoveryCardFiltersDraft = {
  query: string
  sort: string
  storeCategory: string
  drinkCategory: string
  priceCategory: string
  openState: OpenState
  specials: string[]
}

type Props = {
  draft: DiscoveryCardFiltersDraft
  onChange: (next: DiscoveryCardFiltersDraft) => void
  onApply: () => void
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
  const summary = buildHumanSummary(draft)

  return (
    <Card className="bg-card/55 py-0 shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
      <CardContent className="p-4 md:p-5">
        <form
          className="grid gap-3 md:grid-cols-[minmax(0,1fr)_140px_320px] md:items-center"
          onSubmit={(e) => {
            e.preventDefault()
            onApply()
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
            <Badge variant="outline" className="bg-background/40">
              <Tag className="h-3.5 w-3.5 text-secondary" />
              {summary}
            </Badge>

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

          <div className="grid gap-3 md:grid-cols-4">
            <Select
              value={draft.priceCategory}
              onValueChange={(v) => onChange({ ...draft, priceCategory: v })}
            >
              <SelectTrigger className="h-10 text-sm">
                <SelectValue placeholder="가격대" />
              </SelectTrigger>
              <SelectContent>
                {PRICE_CATEGORIES.map((o) => (
                  <SelectItem key={o} value={o}>
                    {o}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
