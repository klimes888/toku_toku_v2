'use client'

import * as React from 'react'

import type { AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'
import { useMainContext } from '@/context/MainContext'
import {
  DiscoveryCardFilters,
  type DiscoveryCardFiltersDraft,
} from '@/components/organisms/discovery-card-filters'
import { DiscoveryCardList } from '@/components/organisms/discovery-card-list'
import {
  getPriceLabelFromRange,
  type PriceRange,
} from '@/components/organisms/discovery-filter-data'

type DiscoveryCardViewProps = {
  locale: AppLocale
}

export function DiscoveryCardView(props: DiscoveryCardViewProps) {
  const { locale } = props
  const { t: msg } = useI18n()

  const {
    stores,
    currentPage,
    totalPages,
    onPageChange,
    isLoading,
    query,
    setQuery,
    sort,
    setSort,
    storeCategory,
    setStoreCategory,
    drinkCategory,
    setDrinkCategory,
    priceCategory,
    setPriceCategory,
    priceMin,
    setPriceMin,
    priceMax,
    setPriceMax,
    openState,
    setOpenState,
    specials,
    setSpecials,
    resetFilters,
  } = useMainContext()

  // Draft state is edited freely, but only applied when pressing "검색".
  const [draft, setDraft] = React.useState<DiscoveryCardFiltersDraft>(() => ({
    query,
    sort,
    storeCategory,
    drinkCategory,
    priceCategory,
    priceMin,
    priceMax,
    openState,
    specials,
  }))

  React.useEffect(() => {
    setDraft({
      query,
      sort,
      storeCategory,
      drinkCategory,
      priceCategory,
      priceMin,
      priceMax,
      openState,
      specials,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    query,
    sort,
    storeCategory,
    drinkCategory,
    priceCategory,
    priceMin,
    priceMax,
    openState,
    specials.join(','),
  ])

  const applyDraft = (nextPriceRange?: PriceRange) => {
    // Apply to parent state (URL sync happens there).
    console.info('[discovery] apply draft', draft)
    setQuery(draft.query)
    setSort(draft.sort)
    setStoreCategory(draft.storeCategory)
    setDrinkCategory(draft.drinkCategory)
    if (nextPriceRange) {
      setPriceMin(nextPriceRange[0])
      setPriceMax(nextPriceRange[1])
      setPriceCategory(getPriceLabelFromRange(nextPriceRange))
    } else {
      setPriceCategory(draft.priceCategory)
    }
    setOpenState(draft.openState)
    setSpecials(draft.specials)
  }

  const resetAndApply = () => {
    console.info('[discovery] reset filters')
    resetFilters()
    setDraft({
      query: '',
      sort: 'latest',
      storeCategory: '전체',
      drinkCategory: '전체',
      priceCategory: '전체',
      priceMin: null,
      priceMax: null,
      openState: 'all',
      specials: [],
    })
  }

  return (
    <section className="absolute inset-0 z-10 overflow-y-auto pt-16 pb-10">
      <div className="mx-auto w-full max-w-[1200px] px-4 md:px-6">
        <div className="mb-4 flex flex-col gap-3">
          <div className="max-w-3xl">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              {msg('discovery.cardView.title')}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground md:text-base">
              {msg('discovery.cardView.description')}
            </p>
          </div>

          <DiscoveryCardFilters
            draft={draft}
            onChange={setDraft}
            onApply={applyDraft}
            onReset={resetAndApply}
          />
        </div>

        <DiscoveryCardList
          locale={locale}
          loading={isLoading}
          stores={stores}
          page={currentPage}
          totalPages={totalPages}
          onChangePage={onPageChange}
          onResetFilters={resetAndApply}
        />
      </div>
    </section>
  )
}
