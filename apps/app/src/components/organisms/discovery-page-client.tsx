'use client'

import * as React from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { DiscoveryHeader } from '@/components/organisms/discovery-header'
import { DiscoveryMapView } from '@/components/organisms/discovery-map-view'
import { DiscoveryNav } from '@/components/organisms/discovery-nav'
import { DiscoveryCardView } from '@/components/organisms/discovery-card-view'
import { useI18n } from '@/i18n/i18nProvider'
import type { GetStoresResult } from '@/actions/main.actions'
import { MainContextProvider, useMainContext } from '@/context/MainContext'

type DiscoveryPageClientProps = {
  initialData: GetStoresResult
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
    setQuery,
    sort,
    setSort,
    setStoreCategory,
    setDrinkCategory,
    setPriceCategory,
    setOpenState,
    setSpecials,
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
    storeCategory,
    drinkCategory,
    priceCategory,
    openState,
    specials.join(','),
    pathname,
    router,
  ])

  return (
    <main className="dark h-screen overflow-hidden bg-background text-foreground">
      <div className="relative h-full w-full">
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

export function DiscoveryPageClient({ initialData }: DiscoveryPageClientProps) {
  const { locale, setLocale } = useI18n()
  const searchParams = useSearchParams()
  const viewRaw = searchParams.get('view')
  const initialViewMode: 'card' | 'map' =
    viewRaw === 'card' || viewRaw === 'map' ? viewRaw : 'map'

  return (
    <MainContextProvider
      initialData={initialData}
      initialViewMode={initialViewMode}
      locale={locale}
      setLocale={setLocale}
    >
      <DiscoveryPageInner />
    </MainContextProvider>
  )
}
