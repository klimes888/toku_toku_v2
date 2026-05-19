'use client'

import { ChevronLeft, ChevronRight, Search, Settings2 } from 'lucide-react'

import { Button } from '@/components/atoms/button'
import { TextInput } from '@/components/atoms/text-input'

type OpenState = 'all' | 'open' | 'closed'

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
  const percentage = ((value - 1) / 4) * 100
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
              !enabled
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-background/70 text-muted-foreground hover:bg-card',
            ].join(' ')}
          >
            전체
          </button>
          <span className="rounded-full border border-border bg-background/70 px-1.5 py-0.5 text-[10px] text-foreground">
            {enabled ? value : '-'}
          </span>
        </div>
      </div>
      <div className="relative h-6">
        <div className="absolute top-1/2 h-1 w-full -translate-y-1/2 rounded-full bg-muted" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-primary transition-all duration-300 ease-out"
          style={{ width: enabled ? `${percentage}%` : '0%' }}
        />
        <input
          type="range"
          min={1}
          max={5}
          step={1}
          value={value}
          onChange={(event) => {
            if (!enabled) onToggle(true)
            onChange(Number(event.currentTarget.value))
          }}
          className="absolute inset-0 w-full cursor-pointer appearance-none bg-transparent
          [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-primary
          [&::-webkit-slider-thumb]:bg-primary-foreground [&::-webkit-slider-thumb]:shadow-[0_0_0_4px_rgba(224,77,58,0.18)]
          [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:rounded-full
          [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-primary-foreground"
        />
      </div>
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
      <select
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        className="h-9 rounded-lg border border-input bg-background/65 px-2.5 text-xs text-foreground outline-none transition focus-visible:ring-4 focus-visible:ring-ring"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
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
          'absolute top-20 bottom-4 left-4 z-20 hidden w-[272px] overflow-y-auto rounded-2xl border border-border bg-[rgba(18,18,20,0.85)] p-2.5 shadow-[0_16px_60px_rgba(0,0,0,0.5)] backdrop-blur-md transition-all duration-300 md:block',
          panelCollapsed ? 'translate-x-[-247px]' : 'translate-x-0',
        ].join(' ')}
      >
        <button
          type="button"
          onClick={onTogglePanelCollapsed}
          className="absolute -right-3 top-4 inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
          aria-label={panelCollapsed ? '필터 패널 펼치기' : '필터 패널 접기'}
        >
          {panelCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>

        <div className={panelCollapsed ? 'pointer-events-none opacity-0' : 'opacity-100 transition'}>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold">필터</h2>
          </div>

          <div className="grid gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <TextInput
                value={query}
                onChange={(event) => onChangeQuery(event.currentTarget.value)}
                placeholder="매장명, 설명, 분위기, 태그"
                className="h-9 rounded-lg bg-background/65 pl-8 text-xs"
              />
            </div>

            <SliderField
              label="혼술 레벨"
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
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={openState === item.key}
                    onClick={() => onChangeOpenState(item.key as OpenState)}
                    className={[
                      'h-8 rounded-lg border text-[11px] font-semibold transition',
                      openState === item.key
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background/65 text-foreground hover:bg-card',
                    ].join(' ')}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-1.5 pt-0.5">
              <Button type="button" className="h-9 flex-1 rounded-lg text-[11px]">
                검색
              </Button>
              <Button type="button" variant="outline" className="h-9 flex-1 rounded-lg text-[11px]" onClick={onResetFilters}>
                <Settings2 className="mr-1 h-3 w-3" />
                초기화
              </Button>
            </div>
          </div>
        </div>
      </aside>

      {mobileFilterOpen ? (
        <div className="absolute inset-0 z-40 md:hidden">
          <button
            type="button"
            onClick={onCloseMobileFilter}
            className="absolute inset-0 bg-black/50"
            aria-label="필터 닫기"
          />
          <div className="absolute right-0 bottom-0 left-0 rounded-t-[1.25rem] border-t border-border bg-[rgba(18,18,20,0.95)] p-4">
            <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-muted" />
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">필터</h2>
              <button type="button" onClick={onCloseMobileFilter} className="text-xs text-muted-foreground">
                닫기
              </button>
            </div>
            <div className="grid gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <TextInput
                  value={query}
                  onChange={(event) => onChangeQuery(event.currentTarget.value)}
                  placeholder="매장명, 설명, 분위기, 태그"
                  className="h-10 rounded-xl bg-background/65 pl-9 text-xs"
                />
              </div>
              <SliderField
                label="혼술 레벨"
                enabled={soloLevelEnabled}
                value={soloLevel}
                onToggle={onToggleSoloLevelEnabled}
                onChange={onChangeSoloLevel}
              />
              <div className="flex gap-2">
                <Button type="button" className="h-10 flex-1 rounded-xl text-xs">
                  검색
                </Button>
                <Button type="button" variant="outline" className="h-10 flex-1 rounded-xl text-xs" onClick={onResetFilters}>
                  초기화
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
