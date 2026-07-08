'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'

import {
  DiscoveryActionButtons,
  DiscoveryFilterSeparator,
  DiscoveryLocationButtons,
  DiscoveryPriceRange,
  DiscoverySearchField,
  DiscoverySpecialButtons,
  DiscoverySortSelect,
  DiscoverySummaryBadge,
} from '@/components/organisms/discovery-filter-shared'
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
    mobileFilterOpen,
    setMobileFilterOpen,
    draftQuery,
    setDraftQuery,
    draftSort,
    setDraftSort,
    draftLocationCategory,
    locationCategoryOptions,
    isLocationCategoryLoading,
    setDraftLocationCategory,
    draftStoreCategory,
    setDraftStoreCategory,
    draftDrinkCategory,
    setDraftDrinkCategory,
    draftPriceCategory,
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

  const sidebarSection = (
    <div className="grid gap-3 rounded-2xl border border-stone-200/80 bg-white/75 p-3">
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-stone-800">필터</h2>
          <DiscoverySummaryBadge
            variant="sidebar"
            locationOptions={locationCategoryOptions}
            locationCategory={draftLocationCategory}
            query={draftQuery}
            openState={draftOpenState}
            specials={draftSpecials}
            priceCategory={draftPriceCategory}
          />
        </div>

        <DiscoverySearchField
          variant="sidebar"
          value={draftQuery}
          onChange={setDraftQuery}
        />

        <DiscoverySortSelect
          variant="sidebar"
          value={draftSort}
          onChange={setDraftSort}
        />

        <DiscoveryLocationButtons
          variant="sidebar"
          current={draftLocationCategory}
          isLoading={isLocationCategoryLoading}
          onChange={setDraftLocationCategory}
          options={locationCategoryOptions}
        />

        <DiscoverySpecialButtons
          variant="sidebar"
          openState={draftOpenState}
          specials={draftSpecials}
          onToggleOpen={() =>
            setDraftOpenState(draftOpenState === 'open' ? 'all' : 'open')
          }
          onToggleSpecial={(key) =>
            setDraftSpecials(
              draftSpecials.includes(key)
                ? draftSpecials.filter((v) => v !== key)
                : [...draftSpecials, key],
            )
          }
        />

        <DiscoveryPriceRange
          variant="sidebar"
          value={[draftPriceMin ?? 0, draftPriceMax ?? 30000]}
          onChange={setDraftPriceRange}
        />

        <DiscoveryFilterSeparator />

        <DiscoveryActionButtons
          variant="sidebar"
          onReset={resetFilters}
          onApply={applyFilters}
        />
      </div>
    </div>
  )

  return (
    <>
      <aside
        className={[
          'absolute top-18 bottom-26 left-4 z-20 hidden w-[300px] rounded-2xl border border-stone-200/80 p-2 shadow-[0_16px_60px_rgba(37,28,20,0.18)] backdrop-blur-md transition-all duration-300 md:block',
          panelCollapsed ? 'translate-x-[-276px]' : 'translate-x-0',
        ].join(' ')}
      >
        <button
          type="button"
          onClick={() => setPanelCollapsed(!panelCollapsed)}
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
          {sidebarSection}
        </ScrollArea>
      </aside>

      <Sheet
        open={mobileFilterOpen}
        onOpenChange={(open) => {
          if (!open) setMobileFilterOpen(false)
        }}
      >
        <SheetContent side="bottom" className="rounded-t-xl">
          <SheetHeader className="p-0">
            <SheetTitle className="text-sm text-stone-800">필터</SheetTitle>
          </SheetHeader>
          <div className="grid gap-3 pt-2">{sidebarSection}</div>
        </SheetContent>
      </Sheet>
    </>
  )
}
