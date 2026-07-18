'use client'

import {
  DiscoveryActionButtons,
  DiscoveryFilterSeparator,
  DiscoveryLocationButtons,
  DiscoveryPriceRange,
  DiscoverySearchField,
  DiscoverySpecialButtons,
  DiscoverySummaryBadge,
} from '@/components/organisms/discovery-filter-shared'
import {
  DEFAULT_PRICE_RANGE,
  getPriceLabelFromRange,
} from '@/components/organisms/discovery-filter-data'
import { useMainContext } from '@/context/MainContext'

export function DiscoveryCardFilters() {
  const {
    draftQuery,
    draftLocationCategory,
    locationCategoryOptions,
    isLocationCategoryLoading,
    setDraftQuery,
    setDraftLocationCategory,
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

  return (
    <div className="rounded-3xl border border-border/60 bg-white/92 py-0 shadow-[0_10px_30px_rgba(15,23,42,0.06)] backdrop-blur-sm dark:bg-card/55 dark:shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
      <div className="p-4 md:p-6">
        <div className="grid gap-3">
          <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_320px] md:items-center">
            <DiscoverySearchField
              variant="card"
              value={draftQuery}
              onChange={setDraftQuery}
            />
            <DiscoveryActionButtons
              variant="card"
              onReset={resetFilters}
              onApply={applyFilters}
            />
          </div>

          <DiscoverySummaryBadge
            variant="card"
            locationOptions={locationCategoryOptions}
            locationCategory={draftLocationCategory}
            query={draftQuery}
            openState={draftOpenState}
            specials={draftSpecials}
            priceCategory={getPriceLabelFromRange([
              draftPriceMin ?? DEFAULT_PRICE_RANGE[0],
              draftPriceMax ?? DEFAULT_PRICE_RANGE[1],
            ])}
          />

          <DiscoveryFilterSeparator />

          <div className="grid gap-3">
            <div className="grid gap-2">
              <p className="text-sm font-semibold tracking-tight text-slate-600 dark:text-muted-foreground">
                지역 선택
              </p>
              <DiscoveryLocationButtons
                variant="card"
                current={draftLocationCategory}
                isLoading={isLocationCategoryLoading}
                onChange={setDraftLocationCategory}
                options={locationCategoryOptions}
              />
            </div>

            <p className="text-sm font-semibold tracking-tight text-slate-600 dark:text-muted-foreground">
              목적에 맞게 필터링하기
            </p>
            <DiscoverySpecialButtons
              variant="card"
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
          </div>

          <DiscoveryPriceRange
            variant="card"
            value={[
              draftPriceMin ?? DEFAULT_PRICE_RANGE[0],
              draftPriceMax ?? DEFAULT_PRICE_RANGE[1],
            ]}
            onChange={setDraftPriceRange}
          />
        </div>
      </div>
    </div>
  )
}
