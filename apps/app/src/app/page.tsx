'use client'

import * as React from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { DiscoveryHeader } from '@/components/organisms/discovery-header'

import { DiscoveryMapView } from '@/components/organisms/discovery-map-view'
import { DiscoveryNav } from '@/components/organisms/discovery-nav'
import { DiscoveryCardView } from '@/components/organisms/discovery-card-view'
import { useI18n } from '@/i18n/i18nProvider'

type ViewMode = 'card' | 'map'
type OpenState = 'all' | 'open' | 'closed'

const STORE_CATEGORIES = ['전체', '이자카야', '야키토리', '선술집', '사케바']
const DRINK_CATEGORIES = ['전체', '사케', '하이볼', '맥주', '소주', '와인']
const PRICE_CATEGORIES = [
  '전체',
  '0엔 ~ 1,000엔',
  '1,000엔 ~ 3,000엔',
  '3,000엔 ~ 5,000엔',
  '5,000엔 ~ 10,000엔',
  '1만엔 ~ 5만엔',
  '5만엔 이상',
]

type SpecialKey = 'yatai' | 'tachinomi' | 'snack_bar' | 'hidden' | 'retro'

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
    STORE_CATEGORIES[0] ?? '전체',
  )
  const [drinkCategory, setDrinkCategory] = React.useState<string>(
    DRINK_CATEGORIES[0] ?? '전체',
  )
  const [priceCategory, setPriceCategory] = React.useState<string>(
    PRICE_CATEGORIES[0] ?? '전체',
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
    setStoreCategory(STORE_CATEGORIES[0] ?? '전체')
    setDrinkCategory(DRINK_CATEGORIES[0] ?? '전체')
    setPriceCategory(PRICE_CATEGORIES[0] ?? '전체')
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

  const normalizeSpecials = (value: string | null): SpecialKey[] => {
    if (!value) return []
    const allowed: SpecialKey[] = [
      'yatai',
      'tachinomi',
      'snack_bar',
      'hidden',
      'retro',
    ]
    return value
      .split(',')
      .map((v) => v.trim())
      .filter((v): v is SpecialKey => (allowed as string[]).includes(v))
  }

  // Restore filter state from URL query (supports direct URL open + back/forward).
  React.useEffect(() => {
    applyingUrlRef.current = true
    try {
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
      if (storeCat && STORE_CATEGORIES.includes(storeCat))
        setStoreCategory(storeCat)
      else setStoreCategory(STORE_CATEGORIES[0] ?? '전체')

      const drink = searchParams.get('drink')
      if (drink && DRINK_CATEGORIES.includes(drink)) setDrinkCategory(drink)
      else setDrinkCategory(DRINK_CATEGORIES[0] ?? '전체')

      const price = searchParams.get('price')
      if (price && PRICE_CATEGORIES.includes(price)) setPriceCategory(price)
      else setPriceCategory(PRICE_CATEGORIES[0] ?? '전체')

      setSpecials(normalizeSpecials(searchParams.get('special')))
    } finally {
      // allow one tick for state to settle, then treat subsequent changes as user-origin
      queueMicrotask(() => {
        applyingUrlRef.current = false
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()])

  // Push current filter state to URL (card view only).
  React.useEffect(() => {
    const currentQs = searchParams.toString()
    if (viewMode !== 'card') return
    if (applyingUrlRef.current) return

    const next = new URLSearchParams(currentQs)

    setQueryParam(next, 'q', query.trim() ? query.trim() : null)
    setQueryParam(next, 'solo', soloLevelEnabled ? String(soloLevel) : null)
    setQueryParam(next, 'talk', talkFreedomEnabled ? String(talkFreedom) : null)
    setQueryParam(next, 'local', localVibeEnabled ? String(localVibe) : null)
    setQueryParam(next, 'open', openState !== 'all' ? openState : null)
    setQueryParam(
      next,
      'storeCategory',
      storeCategory !== (STORE_CATEGORIES[0] ?? '전체') ? storeCategory : null,
    )
    setQueryParam(
      next,
      'drink',
      drinkCategory !== (DRINK_CATEGORIES[0] ?? '전체') ? drinkCategory : null,
    )
    setQueryParam(
      next,
      'price',
      priceCategory !== (PRICE_CATEGORIES[0] ?? '전체') ? priceCategory : null,
    )
    setQueryParam(next, 'special', specials.length ? specials.join(',') : null)

    const nextQs = next.toString()
    if (nextQs === currentQs) return
    router.replace(nextQs ? `${pathname}?${nextQs}` : pathname, { scroll: false })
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
              storeCategories={STORE_CATEGORIES}
              drinkCategories={DRINK_CATEGORIES}
              priceCategories={PRICE_CATEGORIES}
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
            storeCategories={STORE_CATEGORIES}
            drinkCategories={DRINK_CATEGORIES}
            priceCategories={PRICE_CATEGORIES}
          />
        )}
      </div>
    </main>
  )
}
