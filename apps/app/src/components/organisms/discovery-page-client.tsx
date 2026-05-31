'use client'

import * as React from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { DiscoveryHeader } from '@/components/organisms/discovery-header'
import { DiscoveryMapView } from '@/components/organisms/discovery-map-view'
import { DiscoveryNav } from '@/components/organisms/discovery-nav'
import { DiscoveryCardView } from '@/components/organisms/discovery-card-view'
import { useI18n } from '@/i18n/i18nProvider'
import {
  DEFAULT_DRINK_CATEGORY,
  DEFAULT_PRICE_CATEGORY,
  DEFAULT_STORE_CATEGORY,
  DRINK_CATEGORIES,
  PRICE_CATEGORIES,
  STORE_CATEGORIES,
  normalizeSpecials,
  isFilterOption,
} from '@/components/organisms/discovery-filter-data'
import { getStores, searchStores } from '@/actions/main.actions'
import type { GetStoresResult } from '@/actions/main.actions'
import { MainContextProvider, useMainContext } from '@/context/MainContext'

type DiscoveryPageClientProps = {
  initialData: GetStoresResult
}

function DiscoveryPageInner() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { locale, setLocale } = useI18n()

  const {
    viewMode,
    setViewMode,
    mobileFilterOpen,
    setMobileFilterOpen,
    panelCollapsed,
    setPanelCollapsed,
    isLoading,
    stores,
    currentPage,
    totalPages,
    onPageChange,
    query,
    setQuery,
    setSort,
    soloLevelEnabled,
    setSoloLevelEnabled,
    soloLevel,
    setSoloLevel,
    talkFreedomEnabled,
    setTalkFreedomEnabled,
    talkFreedom,
    setTalkFreedom,
    localVibeEnabled,
    setLocalVibeEnabled,
    localVibe,
    setLocalVibe,
    storeCategory,
    setStoreCategory,
    drinkCategory,
    setDrinkCategory,
    priceCategory,
    setPriceCategory,
    openState,
    setOpenState,
    specials,
    toggleSpecial,
    resetFilters,
  } = useMainContext()

  const initializedRef = React.useRef(false)

  const setQueryParam = (
    next: URLSearchParams,
    key: string,
    value: string | null,
  ) => {
    if (!value) next.delete(key)
    else next.set(key, value)
  }

  // Initialize state from URL only once on mount
  React.useEffect(() => {
    if (initializedRef.current) return
    initializedRef.current = true

    const viewRaw = searchParams.get('view')
    if (viewRaw === 'card' || viewRaw === 'map') {
      setViewMode(viewRaw)
    }

    const q = searchParams.get('q') ?? ''
    if (q) setQuery(q)

    const sortRaw = searchParams.get('sort')
    if (sortRaw) setSort(sortRaw)

    const soloRaw = searchParams.get('solo')
    if (soloRaw) {
      const n = Number.parseInt(soloRaw, 10)
      if (Number.isFinite(n) && n >= 1 && n <= 5) {
        setSoloLevelEnabled(true)
        setSoloLevel(n)
      }
    }

    const talkRaw = searchParams.get('talk')
    if (talkRaw) {
      const n = Number.parseInt(talkRaw, 10)
      if (Number.isFinite(n) && n >= 1 && n <= 5) {
        setTalkFreedomEnabled(true)
        setTalkFreedom(n)
      }
    }

    const localRaw = searchParams.get('local')
    if (localRaw) {
      const n = Number.parseInt(localRaw, 10)
      if (Number.isFinite(n) && n >= 1 && n <= 5) {
        setLocalVibeEnabled(true)
        setLocalVibe(n)
      } else if (localRaw === '1') {
        setLocalVibeEnabled(true)
      }
    }

    const openRaw = searchParams.get('open') as any
    if (openRaw === 'open' || openRaw === 'closed') {
      setOpenState(openRaw)
    }

    const storeCat = searchParams.get('storeCategory')
    if (isFilterOption(storeCat, STORE_CATEGORIES)) {
      setStoreCategory(storeCat)
    }

    const drink = searchParams.get('drink')
    if (isFilterOption(drink, DRINK_CATEGORIES)) {
      setDrinkCategory(drink)
    }

    const price = searchParams.get('price')
    if (isFilterOption(price, PRICE_CATEGORIES)) {
      setPriceCategory(price)
    }

    const specialsStr = searchParams.get('special')
    if (specialsStr) {
      // Handle special normalization
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sync query to URL only
  React.useEffect(() => {
    if (!initializedRef.current) return

    const timer = setTimeout(() => {
      const currentQs = searchParams.toString()
      const next = new URLSearchParams(currentQs)

      setQueryParam(next, 'view', viewMode)
      setQueryParam(next, 'q', query.trim() ? query.trim() : null)

      const nextQs = next.toString()
      if (nextQs !== currentQs) {
        router.replace(nextQs ? `${pathname}?${nextQs}` : pathname, {
          scroll: false,
        })
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [viewMode, query, pathname, router, searchParams])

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
            <DiscoveryNav
              panelCollapsed={panelCollapsed}
              onTogglePanelCollapsed={() => setPanelCollapsed(!panelCollapsed)}
              query={query}
              onChangeQuery={setQuery}
              soloLevelEnabled={soloLevelEnabled}
              onToggleSoloLevelEnabled={setSoloLevelEnabled}
              soloLevel={soloLevel}
              onChangeSoloLevel={setSoloLevel}
              talkFreedomEnabled={talkFreedomEnabled}
              onToggleTalkFreedomEnabled={setTalkFreedomEnabled}
              talkFreedom={talkFreedom}
              onChangeTalkFreedom={setTalkFreedom}
              localVibeEnabled={localVibeEnabled}
              onToggleLocalVibeEnabled={setLocalVibeEnabled}
              localVibe={localVibe}
              onChangeLocalVibe={setLocalVibe}
              storeCategory={storeCategory}
              onChangeStoreCategory={setStoreCategory}
              drinkCategory={drinkCategory}
              onChangeDrinkCategory={setDrinkCategory}
              priceCategory={priceCategory}
              onChangePriceCategory={setPriceCategory}
              openState={openState}
              onChangeOpenState={setOpenState}
              onResetFilters={resetFilters}
              mobileFilterOpen={mobileFilterOpen}
              onCloseMobileFilter={() => setMobileFilterOpen(false)}
            />
          </>
        ) : (
          <DiscoveryCardView
            locale={locale}
            stores={stores}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={onPageChange}
            isLoading={isLoading}
            query={query}
            onChangeQuery={setQuery}
            soloLevelEnabled={soloLevelEnabled}
            onToggleSoloLevelEnabled={setSoloLevelEnabled}
            soloLevel={soloLevel}
            onChangeSoloLevel={setSoloLevel}
            talkFreedomEnabled={talkFreedomEnabled}
            onToggleTalkFreedomEnabled={setTalkFreedomEnabled}
            talkFreedom={talkFreedom}
            onChangeTalkFreedom={setTalkFreedom}
            localVibeEnabled={localVibeEnabled}
            onToggleLocalVibeEnabled={setLocalVibeEnabled}
            localVibe={localVibe}
            onChangeLocalVibe={setLocalVibe}
            storeCategory={storeCategory}
            onChangeStoreCategory={setStoreCategory}
            drinkCategory={drinkCategory}
            onChangeDrinkCategory={setDrinkCategory}
            priceCategory={priceCategory}
            onChangePriceCategory={setPriceCategory}
            openState={openState}
            onChangeOpenState={setOpenState}
            specials={specials}
            onToggleSpecial={toggleSpecial}
            onResetFilters={resetFilters}
          />
        )}
      </div>
    </main>
  )
}

export function DiscoveryPageClient({ initialData }: DiscoveryPageClientProps) {
  const { locale, setLocale } = useI18n()

  return (
    <MainContextProvider
      initialData={initialData}
      locale={locale}
      setLocale={setLocale}
    >
      <DiscoveryPageInner />
    </MainContextProvider>
  )
}
