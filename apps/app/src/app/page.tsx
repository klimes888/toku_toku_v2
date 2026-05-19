'use client'

import * as React from 'react'

import { DiscoveryHeader } from '@/components/organisms/discovery-header'
import { DiscoveryNav } from '@/components/organisms/discovery-nav'
import {
  FUKUOKA_CENTER,
  GOOGLE_MAPS_DARK_STYLES,
  GOOGLE_MAPS_DEFAULT_ZOOM,
  loadGoogleMapsApi,
} from '@/config/google-maps'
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

export default function HomePage() {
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
  const [storeCategory, setStoreCategory] = React.useState<string>(STORE_CATEGORIES[0] ?? '전체')
  const [drinkCategory, setDrinkCategory] = React.useState<string>(DRINK_CATEGORIES[0] ?? '전체')
  const [priceCategory, setPriceCategory] = React.useState<string>(PRICE_CATEGORIES[0] ?? '전체')
  const [openState, setOpenState] = React.useState<OpenState>('all')
  const [mapLoading, setMapLoading] = React.useState(true)
  const [mapError, setMapError] = React.useState<string | null>(null)
  const mapRef = React.useRef<HTMLDivElement | null>(null)
  const mapKey = React.useMemo(() => `map-${locale}`, [locale])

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
  }

  React.useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
    if (!apiKey) {
      setMapError('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY가 설정되지 않았습니다.')
      setMapLoading(false)
      return
    }

    let mounted = true
    const setupMap = async () => {
      try {
        setMapLoading(true)
        setMapError(null)
        await loadGoogleMapsApi(apiKey, locale)
        if (!mounted || !mapRef.current || !window.google?.maps) return

        new window.google.maps.Map(mapRef.current, {
          center: FUKUOKA_CENTER,
          zoom: GOOGLE_MAPS_DEFAULT_ZOOM,
          disableDefaultUI: true,
          zoomControl: true,
          streetViewControl: false,
          fullscreenControl: false,
          mapTypeControl: false,
          styles: GOOGLE_MAPS_DARK_STYLES,
        })

        setMapLoading(false)
      } catch (error) {
        if (!mounted) return
        setMapError(error instanceof Error ? error.message : '지도를 불러오지 못했습니다.')
        setMapLoading(false)
      }
    }

    setupMap()
    return () => {
      mounted = false
    }
  }, [locale])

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

        <section className="absolute inset-0 z-10 pt-16">
          <div className="relative h-full w-full overflow-hidden">
            <div key={mapKey} ref={mapRef} className="absolute inset-0" />
            {mapLoading ? (
              <div className="pointer-events-none absolute right-4 bottom-4 rounded-xl border border-border bg-[rgba(18,18,20,0.82)] px-3 py-2 text-[11px] text-muted-foreground backdrop-blur-sm">
                Google Maps 로딩 중...
              </div>
            ) : null}

            {mapError ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="rounded-2xl border border-border bg-[rgba(18,18,20,0.9)] px-5 py-4 text-sm text-muted-foreground">
                  환경변수 `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` 설정 후 새로고침하면 지도가 표시됩니다.
                </div>
              </div>
            ) : null}
          </div>
        </section>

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
      </div>
    </main>
  )
}
