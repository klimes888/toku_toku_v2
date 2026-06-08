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
import {
  DRINK_CATEGORIES,
  PRICE_CATEGORIES,
  STORE_CATEGORIES,
  type OpenState,
} from '@/components/organisms/discovery-filter-data'
import { useMainContext } from '@/context/MainContext'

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

export function DiscoveryNav() {
  const {
    panelCollapsed,
    setPanelCollapsed,
    query,
    setQuery,
    storeCategory,
    setStoreCategory,
    drinkCategory,
    setDrinkCategory,
    priceCategory,
    setPriceCategory,
    openState,
    setOpenState,
    mobileFilterOpen,
    setMobileFilterOpen,
    resetFilters,
  } = useMainContext()

  const onTogglePanelCollapsed = () => setPanelCollapsed(!panelCollapsed)
  const onCloseMobileFilter = () => setMobileFilterOpen(false)
  return (
    <>
      <aside
        className={[
          'absolute top-16 bottom-4 left-4 z-20 hidden w-[256px] rounded-2xl border border-stone-200/80 bg-[rgba(255,255,255,0.92)] p-2 shadow-[0_16px_60px_rgba(37,28,20,0.18)] backdrop-blur-md transition-all duration-300 md:block',
          panelCollapsed ? 'translate-x-[-232px]' : 'translate-x-0',
        ].join(' ')}
      >
        <button
          type="button"
          onClick={onTogglePanelCollapsed}
          className="absolute -right-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-800 shadow-sm transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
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
            <h2 className="text-xs font-semibold text-stone-800">필터</h2>
          </div>

          <div className="grid gap-2 pb-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
                placeholder="매장명, 설명, 분위기, 태그"
                className="h-8 border-stone-200 bg-white pl-8 text-xs text-stone-800 placeholder:text-stone-400"
              />
            </div>
            <SelectField
              label="가게 범주"
              value={storeCategory}
              options={STORE_CATEGORIES}
              onChange={setStoreCategory}
            />
            <SelectField
              label="술 범주"
              value={drinkCategory}
              options={DRINK_CATEGORIES}
              onChange={setDrinkCategory}
            />
            <SelectField
              label="가격 범주"
              value={priceCategory}
              options={PRICE_CATEGORIES}
              onChange={setPriceCategory}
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
                    className="h-7 w-full rounded-lg border-stone-200 px-2 text-[11px] data-[state=active]:bg-stone-900 data-[state=active]:text-white"
                    aria-pressed={openState === item.key}
                    onClick={() => setOpenState(item.key as OpenState)}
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
                className="h-8 flex-1 rounded-lg bg-stone-900 px-2 text-[11px] text-white hover:bg-stone-800"
              >
                검색
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 flex-1 rounded-lg border-stone-200 bg-white px-2 text-[11px] text-stone-700 hover:bg-stone-50"
                onClick={resetFilters}
              >
                <Settings2 className="mr-1 h-3 w-3 text-stone-500" />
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
            <SheetTitle className="text-sm text-stone-800">필터</SheetTitle>
          </SheetHeader>
          <div className="grid gap-3 pt-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
                placeholder="매장명, 설명, 분위기, 태그"
                className="h-9 border-stone-200 bg-white pl-9 text-sm text-stone-800 placeholder:text-stone-400"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Select
                value={storeCategory}
                onValueChange={setStoreCategory}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STORE_CATEGORIES.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={drinkCategory}
                onValueChange={setDrinkCategory}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DRINK_CATEGORIES.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={priceCategory}
                onValueChange={setPriceCategory}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRICE_CATEGORIES.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                    className="h-8 w-full rounded-lg border-stone-200 px-2 text-[11px] data-[state=active]:bg-stone-900 data-[state=active]:text-white"
                    aria-pressed={openState === item.key}
                    onClick={() => setOpenState(item.key as OpenState)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="button" className="h-9 flex-1 rounded-lg bg-stone-900 text-sm text-white hover:bg-stone-800">
                검색
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-9 flex-1 rounded-lg border-stone-200 bg-white text-sm text-stone-700 hover:bg-stone-50"
                onClick={resetFilters}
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
