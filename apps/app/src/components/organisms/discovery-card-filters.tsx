'use client'

import * as React from 'react'
import {
  Clock3,
  HeartHandshake,
  Search,
  Sparkles,
  Store,
  Tag,
  UtensilsCrossed,
} from 'lucide-react'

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
import {
  DRINK_CATEGORIES,
  PRICE_CATEGORIES,
  SPECIAL_FILTERS,
  STORE_CATEGORIES,
  type OpenState,
  type SpecialKey,
} from '@/components/organisms/discovery-filter-data'

export type DiscoveryCardFiltersDraft = {
  query: string
  soloLevelEnabled: boolean
  soloLevel: number
  talkFreedomEnabled: boolean
  talkFreedom: number
  localVibeEnabled: boolean
  localVibe: number
  storeCategory: string
  drinkCategory: string
  priceCategory: string
  openState: OpenState
  specials: SpecialKey[]
}

type Props = {
  draft: DiscoveryCardFiltersDraft
  onChange: (next: DiscoveryCardFiltersDraft) => void
  onApply: () => void
  onReset: () => void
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
  ...SPECIAL_FILTERS.map((item) => ({
    key: item.key,
    label: item.label,
    icon: Sparkles,
  })),
  { key: 'openNow', label: '지금 영업중', icon: Clock3, tone: 'primary' },
]

function buildHumanSummary(opts: DiscoveryCardFiltersDraft) {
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

export function DiscoveryCardFilters({
  draft,
  onChange,
  onApply,
  onReset,
}: Props) {
  const summary = buildHumanSummary(draft)
  const [advancedOpen, setAdvancedOpen] = React.useState(false)

  return (
    <Card className="bg-card/55 py-0 shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
      <CardContent className="p-4 md:p-5">
        <form
          className="grid gap-3 md:grid-cols-[1fr_320px] md:items-center"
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
          <div className="flex w-full items-center justify-between pr-3">
            <div className="grid gap-2">
              <p className="text-xs font-semibold text-muted-foreground">
                핵심 목적
              </p>
              <div className="flex flex-wrap gap-2">
                {SPECIALS.map((s) => {
                  const Icon = s.icon
                  const active =
                    s.key === 'openNow'
                      ? draft.openState === 'open'
                      : s.key === 'solo'
                        ? draft.soloLevelEnabled
                        : s.key === 'dateTalk'
                          ? draft.talkFreedomEnabled
                          : s.key === 'localBar'
                            ? draft.localVibeEnabled
                            : draft.specials.includes(s.key as SpecialKey)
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
                        if (s.key === 'solo') {
                          onChange({
                            ...draft,
                            soloLevelEnabled: !draft.soloLevelEnabled,
                          })
                          return
                        }
                        if (s.key === 'dateTalk') {
                          onChange({
                            ...draft,
                            talkFreedomEnabled: !draft.talkFreedomEnabled,
                          })
                          return
                        }
                        if (s.key === 'localBar') {
                          onChange({
                            ...draft,
                            localVibeEnabled: !draft.localVibeEnabled,
                          })
                          return
                        }
                        const key = s.key as SpecialKey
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
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-xl bg-card/35 px-3 text-xs"
              onClick={() => setAdvancedOpen((v) => !v)}
            >
              {advancedOpen ? '접기' : '펼치기'}
            </Button>
          </div>

          {advancedOpen ? (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <LevelChips
                  label="혼술 레벨"
                  enabled={draft.soloLevelEnabled}
                  value={draft.soloLevel}
                  onToggle={(next) =>
                    onChange({ ...draft, soloLevelEnabled: next })
                  }
                  onChange={(next) => onChange({ ...draft, soloLevel: next })}
                />
                <SliderField
                  label="대화 레벨"
                  enabled={draft.talkFreedomEnabled}
                  value={draft.talkFreedom}
                  onToggle={(next) =>
                    onChange({ ...draft, talkFreedomEnabled: next })
                  }
                  onChange={(next) => onChange({ ...draft, talkFreedom: next })}
                />
                <SliderField
                  label="로컬 지향"
                  enabled={draft.localVibeEnabled}
                  value={draft.localVibe}
                  onToggle={(next) =>
                    onChange({ ...draft, localVibeEnabled: next })
                  }
                  onChange={(next) => onChange({ ...draft, localVibe: next })}
                />
              </div>

              <div className="grid gap-3 md:grid-cols-4">
                <Select
                  value={draft.storeCategory}
                  onValueChange={(v) =>
                    onChange({ ...draft, storeCategory: v })
                  }
                >
                  <SelectTrigger className="h-10 text-sm">
                    <SelectValue placeholder="매장 카테고리" />
                  </SelectTrigger>
                  <SelectContent>
                    {STORE_CATEGORIES.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={draft.drinkCategory}
                  onValueChange={(v) =>
                    onChange({ ...draft, drinkCategory: v })
                  }
                >
                  <SelectTrigger className="h-10 text-sm">
                    <SelectValue placeholder="술 종류" />
                  </SelectTrigger>
                  <SelectContent>
                    {DRINK_CATEGORIES.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={draft.priceCategory}
                  onValueChange={(v) =>
                    onChange({ ...draft, priceCategory: v })
                  }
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

                <Select
                  value={draft.openState}
                  onValueChange={(v) =>
                    onChange({ ...draft, openState: v as OpenState })
                  }
                >
                  <SelectTrigger className="h-10 text-sm">
                    <SelectValue placeholder="영업 상태" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">전체</SelectItem>
                    <SelectItem value="open">영업중</SelectItem>
                    <SelectItem value="closed">영업종료/휴무 포함</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
