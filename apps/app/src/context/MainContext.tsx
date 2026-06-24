'use client'

import * as React from 'react'
import type { AppLocale } from '@/i18n/locales'
import type {
  OpenState,
  SpecialKey,
} from '@/components/organisms/discovery-filter-data'
import type { StoreCard } from '@/components/organisms/discovery-card-list'
import type { GetStoresResult } from '@/actions/main.actions'
import { getStores } from '@/actions/main.actions'
import { mapStoresToCards } from '@/lib/store-mapper'
import type { Store } from '@/types/api'

type StoreDiscoveryFetchErrorLike = Error & {
  details?: string | null
  status?: number
}

function isStoreDiscoveryFetchError(
  error: unknown,
): error is StoreDiscoveryFetchErrorLike {
  return (
    error instanceof Error && error.name === 'StoreDiscoveryFetchError'
  )
}

const PAGE_LIMIT = 20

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
  storeCategory: string
  setStoreCategory: (category: string) => void

  drinkCategory: string
  setDrinkCategory: (category: string) => void

  priceCategory: string
  setPriceCategory: (category: string) => void

  priceMin: number | null
  setPriceMin: (value: number | null) => void

  priceMax: number | null
  setPriceMax: (value: number | null) => void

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
  initialQuery?: string
  initialSort?: string
  initialStoreCategory?: string
  initialDrinkCategory?: string
  initialPriceCategory?: string
  initialViewMode?: 'card' | 'map'
  initialPriceMin?: number | null
  initialPriceMax?: number | null
  initialOpenState?: OpenState
  initialSpecials?: SpecialKey[]
  locale: AppLocale
  setLocale: (locale: AppLocale) => void
}

export function MainContextProvider({
  children,
  initialData,
  initialQuery = '',
  initialSort = 'latest',
  initialStoreCategory = '전체',
  initialDrinkCategory = '전체',
  initialPriceCategory = '전체',
  initialViewMode = 'map',
  initialPriceMin = null,
  initialPriceMax = null,
  initialOpenState = 'all',
  initialSpecials = [],
  locale,
  setLocale,
}: MainContextProviderProps) {
  // View & Display
  const [viewMode, setViewMode] = React.useState<'card' | 'map'>(
    initialViewMode,
  )
  const [mobileFilterOpen, setMobileFilterOpen] = React.useState(false)
  const [panelCollapsed, setPanelCollapsed] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)

  // Store Data
  const [storeDocs, setStoreDocs] = React.useState<Store[]>(initialData.docs)
  const initialStoreDocsRef = React.useRef<Store[]>(initialData.docs)
  const [currentPage, setCurrentPage] = React.useState(initialData.currentPage)
  const [totalPages, setTotalPages] = React.useState(initialData.totalPages)

  // Search & Query
  const [query, setQuery] = React.useState(initialQuery)
  const [sort, setSort] = React.useState(initialSort)

  // Filters
  const [storeCategory, setStoreCategory] = React.useState(initialStoreCategory)
  const [drinkCategory, setDrinkCategory] = React.useState(initialDrinkCategory)
  const [priceCategory, setPriceCategory] = React.useState(initialPriceCategory)
  const [priceMin, setPriceMin] = React.useState<number | null>(initialPriceMin)
  const [priceMax, setPriceMax] = React.useState<number | null>(initialPriceMax)
  const [openState, setOpenState] = React.useState<OpenState>(initialOpenState)
  const [specials, setSpecials] = React.useState<SpecialKey[]>(initialSpecials)

  const resetFilters = React.useCallback(() => {
    setQuery('')
    setSort('latest')
    setStoreCategory('전체')
    setDrinkCategory('전체')
    setPriceCategory('전체')
    setPriceMin(null)
    setPriceMax(null)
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

  const stores = React.useMemo(() => {
    return mapStoresToCards(storeDocs, { locale })
  }, [storeDocs, locale])

  const hasActiveFilters =
    query.trim().length > 0 ||
    storeCategory !== '전체' ||
    drinkCategory !== '전체' ||
    priceCategory !== '전체' ||
    priceMin != null ||
    priceMax != null ||
    openState !== 'all' ||
    specials.length > 0

  React.useEffect(() => {
    const loadStores = async () => {
      setIsLoading(true)
      try {
        console.info('[discovery] fetch start', {
          currentPage,
          sort,
          query: query.trim(),
          storeCategory,
          drinkCategory,
          priceCategory,
          priceMin,
          priceMax,
          openState,
          specials,
        })
        const result = await getStores(currentPage, PAGE_LIMIT, sort, {
          drinkCategory,
          openState,
          priceCategory,
          priceMin,
          priceMax,
          query: query.trim(),
          specials,
          storeCategory,
        })
        console.info('[discovery] fetch result', {
          currentPage: result.currentPage,
          totalDocs: result.totalDocs,
          totalPages: result.totalPages,
          hasNextPage: result.hasNextPage,
          hasPrevPage: result.hasPrevPage,
          docs: result.docs.length,
          hasActiveFilters,
        })

        if (result.docs.length === 0 && !hasActiveFilters && currentPage === 1) {
          setStoreDocs(initialStoreDocsRef.current)
          setTotalPages((prev) => prev || result.totalPages)
          return
        }
        setStoreDocs(result.docs)
        setTotalPages(result.totalPages)
      } catch (error) {
        if (isStoreDiscoveryFetchError(error)) {
          console.error('[discovery] fetch failed', {
            status: error.status,
            message: error.message,
            details: error.details,
          })
        } else {
          console.error('[discovery] fetch failed', error)
        }
        setStoreDocs([])
        setTotalPages(0)
      } finally {
        setIsLoading(false)
      }
    }

    loadStores()
  }, [
    query,
    currentPage,
    sort,
    storeCategory,
    drinkCategory,
    priceCategory,
    priceMin,
    priceMax,
    openState,
    specials,
    hasActiveFilters,
  ])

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
    storeCategory,
    drinkCategory,
    priceCategory,
    priceMin,
    priceMax,
    openState,
    specials.join(','),
  ])

  React.useEffect(() => {
    console.info('[discovery] state', {
      currentPage,
      totalPages,
      query: query.trim(),
      sort,
      storeCategory,
      drinkCategory,
      priceCategory,
      priceMin,
      priceMax,
      openState,
      specials,
      hasActiveFilters,
      storeCount: storeDocs.length,
    })
  }, [
    currentPage,
    totalPages,
    query,
    sort,
    storeCategory,
    drinkCategory,
    priceCategory,
    openState,
    specials,
    hasActiveFilters,
    storeDocs.length,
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
    toggleSpecial,
    resetFilters,
  }

  return <MainContext.Provider value={value}>{children}</MainContext.Provider>
}
