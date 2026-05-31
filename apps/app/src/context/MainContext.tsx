'use client'

import * as React from 'react'
import type { AppLocale } from '@/i18n/locales'
import type {
  OpenState,
  SpecialKey,
} from '@/components/organisms/discovery-filter-data'
import type { StoreCard } from '@/components/organisms/discovery-card-list'
import type { GetStoresResult } from '@/actions/main.actions'
import { getStores, searchStores } from '@/actions/main.actions'

export interface MainContextValue {
  // View & Display
  locale: AppLocale
  setLocale: (locale: AppLocale) => void
  viewMode: 'card' | 'map'
  setViewMode: (mode: 'card' | 'map') => void
  mobileFilterOpen: boolean
  setMobileFilterOpen: (open: boolean) => void
  panelCollapsed: boolean
  setPanelCollapsed: (collapsed: boolean) => void
  isLoading: boolean

  // Store Data
  stores: StoreCard[]
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void

  // Search & Query
  query: string
  setQuery: (query: string) => void
  sort: string
  setSort: (sort: string) => void

  // Filters
  soloLevelEnabled: boolean
  setSoloLevelEnabled: (enabled: boolean) => void
  soloLevel: number
  setSoloLevel: (level: number) => void

  talkFreedomEnabled: boolean
  setTalkFreedomEnabled: (enabled: boolean) => void
  talkFreedom: number
  setTalkFreedom: (freedom: number) => void

  localVibeEnabled: boolean
  setLocalVibeEnabled: (enabled: boolean) => void
  localVibe: number
  setLocalVibe: (vibe: number) => void

  storeCategory: string
  setStoreCategory: (category: string) => void

  drinkCategory: string
  setDrinkCategory: (category: string) => void

  priceCategory: string
  setPriceCategory: (category: string) => void

  openState: OpenState
  setOpenState: (state: OpenState) => void

  specials: SpecialKey[]
  setSpecials: (specials: SpecialKey[]) => void
  toggleSpecial: (key: SpecialKey) => void

  // Actions
  resetFilters: () => void
}

const MainContext = React.createContext<MainContextValue | undefined>(undefined)

export function useMainContext() {
  const context = React.useContext(MainContext)
  if (!context) {
    throw new Error('useMainContext must be used within MainContextProvider')
  }
  return context
}

interface MainContextProviderProps {
  children: React.ReactNode
  initialData: GetStoresResult
  locale: AppLocale
  setLocale: (locale: AppLocale) => void
}

export function MainContextProvider({
  children,
  initialData,
  locale,
  setLocale,
}: MainContextProviderProps) {
  // View & Display
  const [viewMode, setViewMode] = React.useState<'card' | 'map'>('map')
  const [mobileFilterOpen, setMobileFilterOpen] = React.useState(false)
  const [panelCollapsed, setPanelCollapsed] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)

  // Store Data
  const [stores, setStores] = React.useState(initialData.cards)
  const [currentPage, setCurrentPage] = React.useState(initialData.currentPage)
  const [totalPages, setTotalPages] = React.useState(initialData.totalPages)

  // Search & Query
  const [query, setQuery] = React.useState('')
  const [sort, setSort] = React.useState('-createdAt')

  // Filters
  const [soloLevelEnabled, setSoloLevelEnabled] = React.useState(false)
  const [soloLevel, setSoloLevel] = React.useState(3)

  const [talkFreedomEnabled, setTalkFreedomEnabled] = React.useState(false)
  const [talkFreedom, setTalkFreedom] = React.useState(3)

  const [localVibeEnabled, setLocalVibeEnabled] = React.useState(false)
  const [localVibe, setLocalVibe] = React.useState(3)

  const [storeCategory, setStoreCategory] = React.useState('전체')
  const [drinkCategory, setDrinkCategory] = React.useState('전체')
  const [priceCategory, setPriceCategory] = React.useState('전체')
  const [openState, setOpenState] = React.useState<OpenState>('all')
  const [specials, setSpecials] = React.useState<SpecialKey[]>([])

  const resetFilters = React.useCallback(() => {
    setQuery('')
    setSoloLevelEnabled(false)
    setTalkFreedomEnabled(false)
    setLocalVibeEnabled(false)
    setSoloLevel(3)
    setTalkFreedom(3)
    setLocalVibe(3)
    setStoreCategory('전체')
    setDrinkCategory('전체')
    setPriceCategory('전체')
    setOpenState('all')
    setSpecials([])
  }, [])

  const toggleSpecial = React.useCallback((key: SpecialKey) => {
    setSpecials((prev) =>
      prev.includes(key) ? prev.filter((v) => v !== key) : [...prev, key],
    )
  }, [])

  const onPageChange = React.useCallback((page: number) => {
    setCurrentPage(page)
  }, [])

  // Load stores when query or page changes.
  React.useEffect(() => {
    const loadStores = async () => {
      setIsLoading(true)
      try {
        let result: GetStoresResult
        if (query.trim()) {
          result = await searchStores(query, currentPage, 20, sort)
        } else {
          result = await getStores(currentPage, 20, sort)
        }
        setStores(result.cards)
        setTotalPages(result.totalPages)
      } finally {
        setIsLoading(false)
      }
    }

    loadStores()
  }, [query, currentPage, sort])

  // When query changes, jump back to page 1 (fetch will happen via effect above).
  React.useEffect(() => {
    if (currentPage !== 1) setCurrentPage(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  // Reset page to 1 when filters change
  React.useEffect(() => {
    if (currentPage > 1) {
      setCurrentPage(1)
    }
  }, [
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
    specials.join(','),
  ])

  const value: MainContextValue = {
    locale,
    setLocale,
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
    sort,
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
    setSpecials,
    toggleSpecial,
    resetFilters,
  }

  return <MainContext.Provider value={value}>{children}</MainContext.Provider>
}
