'use client'

import { ChevronLeft, ChevronRight, Search, Settings2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Slider } from '@/components/ui/slider'

type OpenState = 'all' | 'open' | 'closed'

function SoloLevelField({
  enabled,
  value,
  onToggle,
  onChange,
}: {
  enabled: boolean
  value: number
  onToggle: (next: boolean) => void
  onChange: (next: number) => void
}) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          혼술 레벨
        </span>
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
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((level) => {
          const active = enabled && value === level
          return (
            <Button
              key={level}
              type="button"
              size="sm"
              variant={active ? 'default' : 'outline'}
              className="h-8 w-full rounded-lg px-2 text-[11px]"
              aria-pressed={active}
              onClick={() => {
                if (!enabled) onToggle(true)
                onChange(level)
              }}
            >
              LV.{level}
            </Button>
          )
        })}
      </div>
    </div>
  )
}

type DiscoveryNavProps = {
  panelCollapsed: boolean
  onTogglePanelCollapsed: () => void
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
  onResetFilters: () => void
  mobileFilterOpen: boolean
  onCloseMobileFilter: () => void
  storeCategories: string[]
  drinkCategories: string[]
  priceCategories: string[]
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
    <label className="grid gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggle(!enabled)}
            className={[
              'h-6 rounded-md border px-1.5 text-[10px] font-semibold transition',
              enabled
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-background/70 text-muted-foreground hover:bg-card',
            ].join(' ')}
            aria-pressed={enabled}
          >
            {enabled ? 'ON' : 'OFF'}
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
    </label>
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

export function DiscoveryNav({
  panelCollapsed,
  onTogglePanelCollapsed,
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
  onResetFilters,
  mobileFilterOpen,
  onCloseMobileFilter,
  storeCategories,
  drinkCategories,
  priceCategories,
}: DiscoveryNavProps) {
  return (
    <>
      <aside
        className={[
          'absolute top-16 bottom-4 left-4 z-20 hidden w-[256px] rounded-2xl border border-border bg-card/70 p-2 shadow-[0_16px_60px_rgba(0,0,0,0.5)] backdrop-blur-md transition-all duration-300 md:block',
          panelCollapsed ? 'translate-x-[-232px]' : 'translate-x-0',
        ].join(' ')}
      >
        <button
          type="button"
          onClick={onTogglePanelCollapsed}
          className="absolute -right-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
          aria-label={panelCollapsed ? '필터 패널 펼치기' : '필터 패널 접기'}
        >
          {panelCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>

        <ScrollArea
          className={
            panelCollapsed
              ? 'pointer-events-none opacity-0'
              : 'h-full opacity-100 transition'
          }
        >
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold">필터</h2>
          </div>

          <div className="grid gap-2 pb-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => onChangeQuery(event.currentTarget.value)}
                placeholder="매장명, 설명, 분위기, 태그"
                className="h-8 pl-8 text-xs"
              />
            </div>

            <SoloLevelField
              enabled={soloLevelEnabled}
              value={soloLevel}
              onToggle={onToggleSoloLevelEnabled}
              onChange={onChangeSoloLevel}
            />
            <SelectField
              label="가게 범주"
              value={storeCategory}
              options={storeCategories}
              onChange={onChangeStoreCategory}
            />
            <SelectField
              label="술 범주"
              value={drinkCategory}
              options={drinkCategories}
              onChange={onChangeDrinkCategory}
            />
            <SelectField
              label="가격 범주"
              value={priceCategory}
              options={priceCategories}
              onChange={onChangePriceCategory}
            />
            <SliderField
              label="대화 참여 자유도"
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

            <div className="grid gap-1.5">
              <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                현재 운영중 여부
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { key: 'all', label: '전체' },
                  { key: 'open', label: '운영중' },
                  { key: 'closed', label: '휴무' },
                ].map((item) => (
                  <Button
                    key={item.key}
                    type="button"
                    size="sm"
                    variant={openState === item.key ? 'default' : 'outline'}
                    className="h-7 w-full rounded-lg px-2 text-[11px]"
                    aria-pressed={openState === item.key}
                    onClick={() => onChangeOpenState(item.key as OpenState)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex gap-1.5 pt-0.5">
              <Button
                type="button"
                size="sm"
                className="h-8 flex-1 rounded-lg px-2 text-[11px]"
              >
                검색
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 flex-1 rounded-lg px-2 text-[11px]"
                onClick={onResetFilters}
              >
                <Settings2 className="mr-1 h-3 w-3" />
                초기화
              </Button>
            </div>
          </div>
        </ScrollArea>
      </aside>

      <Sheet
        open={mobileFilterOpen}
        onOpenChange={(open) => {
          if (!open) onCloseMobileFilter()
        }}
      >
        <SheetContent side="bottom" className="rounded-t-xl">
          <SheetHeader className="p-0">
            <SheetTitle className="text-sm">필터</SheetTitle>
          </SheetHeader>
          <div className="grid gap-3 pt-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => onChangeQuery(event.currentTarget.value)}
                placeholder="매장명, 설명, 분위기, 태그"
                className="h-9 pl-9 text-sm"
              />
            </div>
            <SoloLevelField
              enabled={soloLevelEnabled}
              value={soloLevel}
              onToggle={onToggleSoloLevelEnabled}
              onChange={onChangeSoloLevel}
            />
            <div className="grid grid-cols-3 gap-2">
              <Select
                value={storeCategory}
                onValueChange={onChangeStoreCategory}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {storeCategories.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={drinkCategory}
                onValueChange={onChangeDrinkCategory}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {drinkCategories.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={priceCategory}
                onValueChange={onChangePriceCategory}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {priceCategories.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <SliderField
                label="대화 참여 자유도"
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
            <div className="grid gap-1.5">
              <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                현재 운영중 여부
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { key: 'all', label: '전체' },
                  { key: 'open', label: '운영중' },
                  { key: 'closed', label: '휴무' },
                ].map((item) => (
                  <Button
                    key={item.key}
                    type="button"
                    size="sm"
                    variant={openState === item.key ? 'default' : 'outline'}
                    className="h-8 w-full rounded-lg px-2 text-[11px]"
                    aria-pressed={openState === item.key}
                    onClick={() => onChangeOpenState(item.key as OpenState)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="button" className="h-9 flex-1 rounded-lg text-sm">
                검색
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-9 flex-1 rounded-lg text-sm"
                onClick={onResetFilters}
              >
                초기화
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
