'use client'

import {
  DiscoveryActionButtons,
  DiscoveryFilterSeparator,
  DiscoveryPriceRange,
  DiscoverySearchField,
  DiscoverySpecialButtons,
  DiscoverySortSelect,
  DiscoverySummaryBadge,
} from '@/components/organisms/discovery-filter-shared'
import { DEFAULT_PRICE_RANGE, getPriceLabelFromRange } from '@/components/organisms/discovery-filter-data'
import { useMainContext } from '@/context/MainContext'

export function DiscoveryCardFilters() {
  const {
    draftQuery,
    setDraftQuery,
    draftSort,
    setDraftSort,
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
    <div className="rounded-2xl bg-card/55 py-0 shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
      <div className="p-4 md:p-5">
        <div className="grid gap-3">
          <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_140px_320px] md:items-center">
            <DiscoverySearchField
              variant="card"
              value={draftQuery}
              onChange={setDraftQuery}
            />
            <DiscoverySortSelect
              variant="card"
              value={draftSort}
              onChange={setDraftSort}
            />
            <DiscoveryActionButtons
              variant="card"
              onReset={resetFilters}
              onApply={applyFilters}
            />
          </div>

          <DiscoverySummaryBadge
            variant="card"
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
            <p className="text-sm font-semibold text-muted-foreground">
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
