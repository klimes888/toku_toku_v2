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
  type OpenState,
  type SpecialKey,
} from '@/components/organisms/discovery-filter-data'
import { getStores, searchStores } from '@/actions/main.actions'
import type { GetStoresResult } from '@/actions/main.actions'
import type { StoreCard } from '@/components/organisms/discovery-card-list'

type ViewMode = 'card' | 'map'

type DiscoveryPageClientProps = {
  initialData: GetStoresResult
}

export function DiscoveryPageClient({ initialData }: DiscoveryPageClientProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { locale, setLocale } = useI18n()

  const [viewMode, setViewMode] = React.useState<ViewMode>('map')
  const [mobileFilterOpen, setMobileFilterOpen] = React.useState(false)
  const [panelCollapsed, setPanelCollapsed] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [soloLevelEnabled, setSoloLevelEnabled] = React.useState(false)
  const [talkFreedomEnabled, setTalkFreedomEnabled] = React.useState(false)
  const [localVibeEnabled, setLocalVibeEnabled] = React.useState(false)
  const [soloLevel, setSoloLevel] = React.useState(3)
  const [talkFreedom, setTalkFreedom] = React.useState(3)
  const [localVibe, setLocalVibe] = React.useState(3)
  const [storeCategory, setStoreCategory] = React.useState<string>(
    DEFAULT_STORE_CATEGORY,
  )
  const [drinkCategory, setDrinkCategory] = React.useState<string>(
    DEFAULT_DRINK_CATEGORY,
  )
  const [priceCategory, setPriceCategory] = React.useState<string>(
    DEFAULT_PRICE_CATEGORY,
  )
  const [openState, setOpenState] = React.useState<OpenState>('all')
  const [specials, setSpecials] = React.useState<SpecialKey[]>([])
  const [stores, setStores] = React.useState(initialData.cards)
  const [currentPage, setCurrentPage] = React.useState(initialData.currentPage)
  const [totalPages, setTotalPages] = React.useState(initialData.totalPages)
  const [isLoading, setIsLoading] = React.useState(false)

  const initializedRef = React.useRef(false)

  const resetFilters = () => {
    setQuery('')
    setSoloLevelEnabled(false)
    setTalkFreedomEnabled(false)
    setLocalVibeEnabled(false)
    setSoloLevel(3)
    setTalkFreedom(3)
    setLocalVibe(3)
    setStoreCategory(DEFAULT_STORE_CATEGORY)
    setDrinkCategory(DEFAULT_DRINK_CATEGORY)
    setPriceCategory(DEFAULT_PRICE_CATEGORY)
    setOpenState('all')
    setSpecials([])
  }

  const loadStoresImpl = React.useCallback(
    async (pageNum: number, searchQuery: string) => {
      setIsLoading(true)
      try {
        let result: GetStoresResult
        if (searchQuery.trim()) {
          result = await searchStores(searchQuery, pageNum, 20)
        } else {
          result = await getStores(pageNum, 20)
        }
        setStores(result.cards)
        setCurrentPage(result.currentPage)
        setTotalPages(result.totalPages)
      } finally {
        setIsLoading(false)
      }
    },
    [],
  )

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

    const openRaw = searchParams.get('open') as OpenState | null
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
      setSpecials(normalizeSpecials(specialsStr))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Load stores when query changes
  React.useEffect(() => {
    if (!initializedRef.current) return
    // loadStoresImpl(1, query)
  }, [query, loadStoresImpl])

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
              onTogglePanelCollapsed={() => setPanelCollapsed((prev) => !prev)}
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
            onPageChange={(page) => loadStoresImpl(page, query)}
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
            onToggleSpecial={(key) =>
              setSpecials((prev) =>
                prev.includes(key)
                  ? prev.filter((v) => v !== key)
                  : [...prev, key],
              )
            }
            onResetFilters={resetFilters}
          />
        )}
      </div>
    </main>
  )
}
