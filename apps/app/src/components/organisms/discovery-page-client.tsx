'use client'

import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'

import { DiscoveryHeader } from '@/components/organisms/discovery-header'
import { DiscoveryMapView } from '@/components/organisms/discovery-map-view'
import { DiscoveryNav } from '@/components/organisms/discovery-nav'
import { DiscoveryCardView } from '@/components/organisms/discovery-card-view'
import { SurveyOnboardingModal } from '@/components/organisms/survey-onboarding-modal'
import { useI18n } from '@/i18n/i18nProvider'
import type { GetStoresResult } from '@/actions/main.actions'
import { MainContextProvider, useMainContext } from '@/context/MainContext'
import type {
  OpenState,
  SpecialKey,
} from '@/components/organisms/discovery-filter-data'

type DiscoveryPageClientProps = {
  initialData: GetStoresResult
  initialQuery?: string
  initialSort?: string
  initialLocationCategory?: string
  initialStoreCategory?: string
  initialDrinkCategory?: string
  initialPriceCategory?: string
  initialOpenState?: OpenState
  initialSpecials?: SpecialKey[]
  initialPriceMin?: number | null
  initialPriceMax?: number | null
  initialViewMode: 'card' | 'map'
}

function DiscoveryPageInner() {
  const router = useRouter()
  const pathname = usePathname()
  const { locale, setLocale } = useI18n()

  const {
    viewMode,
    setViewMode,
    setMobileFilterOpen,
    query,
    sort,
    locationCategory,
    priceMin,
    priceMax,
    storeCategory,
    drinkCategory,
    priceCategory,
    openState,
    specials,
  } = useMainContext()

  const setQueryParam = (
    next: URLSearchParams,
    key: string,
    value: string | null,
  ) => {
    if (!value) next.delete(key)
    else next.set(key, value)
  }

  // Sync view / query / filters to URL
  React.useEffect(() => {
    const timer = setTimeout(() => {
      const currentQs = window.location.search.startsWith('?')
        ? window.location.search.slice(1)
        : window.location.search

      const next = new URLSearchParams(currentQs)

      setQueryParam(next, 'view', viewMode)
      setQueryParam(next, 'q', query.trim() ? query.trim() : null)
      setQueryParam(next, 'sort', sort ? sort : null)
      setQueryParam(
        next,
        'location',
        locationCategory !== '전체' ? locationCategory : null,
      )

      setQueryParam(
        next,
        'storeCategory',
        storeCategory !== '전체' ? storeCategory : null,
      )
      setQueryParam(
        next,
        'drink',
        drinkCategory !== '전체' ? drinkCategory : null,
      )
      setQueryParam(
        next,
        'price',
        priceCategory !== '전체' ? priceCategory : null,
      )
      setQueryParam(
        next,
        'priceMin',
        priceMin != null ? String(priceMin) : null,
      )
      setQueryParam(
        next,
        'priceMax',
        priceMax != null ? String(priceMax) : null,
      )

      setQueryParam(next, 'open', openState !== 'all' ? openState : null)

      setQueryParam(
        next,
        'special',
        specials.length ? specials.join(',') : null,
      )

      const nextQs = next.toString()
      if (nextQs !== currentQs) {
        router.replace(nextQs ? `${pathname}?${nextQs}` : pathname, {
          scroll: false,
        })
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [
    viewMode,
    query,
    sort,
    locationCategory,
    storeCategory,
    drinkCategory,
    priceCategory,
    priceMin,
    priceMax,
    openState,
    specials.join(','),
    pathname,
    router,
  ])

  return (
    <main className="h-screen overflow-hidden bg-background text-foreground">
      <div className="relative h-full w-full">
        <SurveyOnboardingModal />
        <DiscoveryHeader
          viewMode={viewMode}
          onChangeViewMode={setViewMode}
          locale={locale}
          onChangeLocale={setLocale}
          onOpenMobileFilter={() => setMobileFilterOpen(true)}
        />
        {viewMode === 'map' ? (
          <>
            <DiscoveryMapView locale={locale} />
            <DiscoveryNav />
          </>
        ) : (
          <DiscoveryCardView locale={locale} />
        )}
      </div>
    </main>
  )
}

export function DiscoveryPageClient({
  initialData,
  initialQuery = '',
  initialSort = 'latest',
  initialLocationCategory = '전체',
  initialStoreCategory = '전체',
  initialDrinkCategory = '전체',
  initialPriceCategory = '전체',
  initialViewMode = 'map',
  initialPriceMin = null,
  initialPriceMax = null,
  initialOpenState = 'all',
  initialSpecials = [],
}: DiscoveryPageClientProps) {
  const { locale, setLocale } = useI18n()

  return (
    <MainContextProvider
      initialData={initialData}
      initialQuery={initialQuery}
      initialSort={initialSort}
      initialLocationCategory={initialLocationCategory}
      initialStoreCategory={initialStoreCategory}
      initialDrinkCategory={initialDrinkCategory}
      initialPriceCategory={initialPriceCategory}
      initialViewMode={initialViewMode}
      initialPriceMin={initialPriceMin}
      initialPriceMax={initialPriceMax}
      initialOpenState={initialOpenState}
      initialSpecials={initialSpecials}
      locale={locale}
      setLocale={setLocale}
    >
      <DiscoveryPageInner />
    </MainContextProvider>
  )
}
