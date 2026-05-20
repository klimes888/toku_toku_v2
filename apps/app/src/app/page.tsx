'use client'

import * as React from 'react'

import { DiscoveryHeader } from '@/components/organisms/discovery-header'
import { DiscoveryCardContent } from '@/components/organisms/discovery-card-content'
import { DiscoveryMapView } from '@/components/organisms/discovery-map-view'
import { DiscoveryNav } from '@/components/organisms/discovery-nav'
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
          <DiscoveryCardContent
            locale={locale}
            query={query}
            onChangeQuery={setQuery}
            storeCategory={storeCategory}
            onChangeStoreCategory={setStoreCategory}
            drinkCategory={drinkCategory}
            onChangeDrinkCategory={setDrinkCategory}
            priceCategory={priceCategory}
            onChangePriceCategory={setPriceCategory}
            openState={openState}
            onChangeOpenState={setOpenState}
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
