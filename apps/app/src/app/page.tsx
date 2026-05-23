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

type ViewMode = 'card' | 'map'

export default function HomePage() {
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

  const applyingUrlRef = React.useRef(false)

  const setQueryParam = (
    next: URLSearchParams,
    key: string,
    value: string | null,
  ) => {
    if (!value) next.delete(key)
    else next.set(key, value)
  }

  // Restore filter state from URL query (supports direct URL open + back/forward).
  React.useEffect(() => {
    applyingUrlRef.current = true
    try {
      const viewRaw = searchParams.get('view')
      setViewMode(viewRaw === 'card' || viewRaw === 'map' ? viewRaw : 'map')

      const q = searchParams.get('q') ?? ''
      setQuery(q)

      const soloRaw = searchParams.get('solo')
      if (soloRaw) {
        const n = Number.parseInt(soloRaw, 10)
        if (Number.isFinite(n) && n >= 1 && n <= 5) {
          setSoloLevelEnabled(true)
          setSoloLevel(n)
        }
      } else {
        setSoloLevelEnabled(false)
      }

      const talkRaw = searchParams.get('talk')
      if (talkRaw) {
        const n = Number.parseInt(talkRaw, 10)
        if (Number.isFinite(n) && n >= 1 && n <= 5) {
          setTalkFreedomEnabled(true)
          setTalkFreedom(n)
        }
      } else {
        setTalkFreedomEnabled(false)
      }

      const localRaw = searchParams.get('local')
      if (localRaw) {
        const n = Number.parseInt(localRaw, 10)
        if (Number.isFinite(n) && n >= 1 && n <= 5) {
          setLocalVibeEnabled(true)
          setLocalVibe(n)
        } else if (localRaw === '1') {
          setLocalVibeEnabled(true)
        } else {
          setLocalVibeEnabled(false)
        }
      } else {
        setLocalVibeEnabled(false)
      }

      const openRaw = searchParams.get('open') as OpenState | null
      setOpenState(openRaw === 'open' || openRaw === 'closed' ? openRaw : 'all')

      const storeCat = searchParams.get('storeCategory')
      if (isFilterOption(storeCat, STORE_CATEGORIES)) setStoreCategory(storeCat)
      else setStoreCategory(DEFAULT_STORE_CATEGORY)

      const drink = searchParams.get('drink')
      if (isFilterOption(drink, DRINK_CATEGORIES)) setDrinkCategory(drink)
      else setDrinkCategory(DEFAULT_DRINK_CATEGORY)

      const price = searchParams.get('price')
      if (isFilterOption(price, PRICE_CATEGORIES)) setPriceCategory(price)
      else setPriceCategory(DEFAULT_PRICE_CATEGORY)

      setSpecials(normalizeSpecials(searchParams.get('special')))
    } finally {
      // allow one tick for state to settle, then treat subsequent changes as user-origin
      queueMicrotask(() => {
        applyingUrlRef.current = false
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()])

  // Push current view + filter state to URL (supports share/back-forward across map/card).
  React.useEffect(() => {
    const currentQs = searchParams.toString()
    if (applyingUrlRef.current) return

    const next = new URLSearchParams(currentQs)

    setQueryParam(next, 'view', viewMode)
    setQueryParam(next, 'q', query.trim() ? query.trim() : null)
    setQueryParam(next, 'solo', soloLevelEnabled ? String(soloLevel) : null)
    setQueryParam(next, 'talk', talkFreedomEnabled ? String(talkFreedom) : null)
    setQueryParam(next, 'local', localVibeEnabled ? String(localVibe) : null)
    setQueryParam(next, 'open', openState !== 'all' ? openState : null)
    setQueryParam(
      next,
      'storeCategory',
      storeCategory !== DEFAULT_STORE_CATEGORY ? storeCategory : null,
    )
    setQueryParam(
      next,
      'drink',
      drinkCategory !== DEFAULT_DRINK_CATEGORY ? drinkCategory : null,
    )
    setQueryParam(
      next,
      'price',
      priceCategory !== DEFAULT_PRICE_CATEGORY ? priceCategory : null,
    )
    setQueryParam(next, 'special', specials.length ? specials.join(',') : null)

    const nextQs = next.toString()
    if (nextQs === currentQs) return
    router.replace(nextQs ? `${pathname}?${nextQs}` : pathname, {
      scroll: false,
    })
  }, [
    viewMode,
    query,
    soloLevelEnabled,
    soloLevel,
    talkFreedomEnabled,
    talkFreedom,
    localVibeEnabled,
    localVibe,
    storeCategory,
    drinkCategory,
    priceCategory,
    openState,
    specials,
    pathname,
    router,
    searchParams.toString(),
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
