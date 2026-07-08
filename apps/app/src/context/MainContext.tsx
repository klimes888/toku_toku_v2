'use client'

import * as React from 'react'
import type { AppLocale } from '@/i18n/locales'
import type {
  LocationFilterOption,
  OpenState,
  SpecialKey,
} from '@/components/organisms/discovery-filter-data'
import { getPriceLabelFromRange, type PriceRange } from '@/components/organisms/discovery-filter-data'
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

async function fetchLocationCategoryTree(): Promise<LocationFilterOption[]> {
  const base = process.env.NEXT_PUBLIC_SERVER_URL
  if (!base) {
    throw new Error('NEXT_PUBLIC_SERVER_URL is not set')
  }

  const response = await fetch(`${base}/api/location-categories/public/tree`, {
    cache: 'no-store',
  })

  if (!response.ok) {
    const message = await response.text()
    throw new Error(
      message || `Failed to fetch location categories (${response.status})`,
    )
  }

  const data = (await response.json()) as { docs?: LocationFilterOption[] }
  return Array.isArray(data.docs) ? data.docs : []
}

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
  sort: string

  // Filters
  locationCategory: string
  locationCategoryOptions: LocationFilterOption[]
  isLocationCategoryLoading: boolean
  storeCategory: string

  drinkCategory: string

  priceCategory: string

  priceMin: number | null

  priceMax: number | null

  openState: OpenState

  specials: SpecialKey[]

  // Draft Filters
  draftQuery: string
  setDraftQuery: (query: string) => void
  draftSort: string
  setDraftSort: (sort: string) => void
  draftLocationCategory: string
  setDraftLocationCategory: (category: string) => void
  draftStoreCategory: string
  setDraftStoreCategory: (category: string) => void
  draftDrinkCategory: string
  setDraftDrinkCategory: (category: string) => void
  draftPriceCategory: string
  setDraftPriceCategory: (category: string) => void
  draftPriceMin: number | null
  setDraftPriceMin: (value: number | null) => void
  draftPriceMax: number | null
  setDraftPriceMax: (value: number | null) => void
  draftOpenState: OpenState
  setDraftOpenState: (state: OpenState) => void
  draftSpecials: SpecialKey[]
  setDraftSpecials: (specials: SpecialKey[]) => void
  toggleDraftSpecial: (key: SpecialKey) => void
  setDraftPriceRange: (range: PriceRange) => void

  // Actions
  applyFilters: () => void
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
  initialLocationCategory?: string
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
  initialLocationCategory = '전체',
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

  // Applied Search & Query
  const [query, setQuery] = React.useState(initialQuery)
  const [sort, setSort] = React.useState(initialSort)
  const [locationCategory, setLocationCategory] =
    React.useState(initialLocationCategory)
  const [storeCategory, setStoreCategory] =
    React.useState(initialStoreCategory)
  const [drinkCategory, setDrinkCategory] =
    React.useState(initialDrinkCategory)
  const [priceCategory, setPriceCategory] =
    React.useState(initialPriceCategory)
  const [priceMin, setPriceMin] = React.useState<number | null>(initialPriceMin)
  const [priceMax, setPriceMax] = React.useState<number | null>(initialPriceMax)
  const [openState, setOpenState] = React.useState<OpenState>(initialOpenState)
  const [specials, setSpecials] = React.useState<SpecialKey[]>(initialSpecials)
  const [locationCategoryOptions, setLocationCategoryOptions] = React.useState<
    LocationFilterOption[]
  >([])
  const [isLocationCategoryLoading, setIsLocationCategoryLoading] =
    React.useState(true)

  // Draft Filters
  const [draftQuery, setDraftQuery] = React.useState(initialQuery)
  const [draftSort, setDraftSort] = React.useState(initialSort)
  const [draftLocationCategory, setDraftLocationCategory] = React.useState(
    initialLocationCategory,
  )
  const [draftStoreCategory, setDraftStoreCategory] = React.useState(
    initialStoreCategory,
  )
  const [draftDrinkCategory, setDraftDrinkCategory] = React.useState(
    initialDrinkCategory,
  )
  const [draftPriceCategory, setDraftPriceCategory] = React.useState(
    initialPriceCategory,
  )
  const [draftPriceMin, setDraftPriceMin] = React.useState<number | null>(
    initialPriceMin,
  )
  const [draftPriceMax, setDraftPriceMax] = React.useState<number | null>(
    initialPriceMax,
  )
  const [draftOpenState, setDraftOpenState] =
    React.useState<OpenState>(initialOpenState)
  const [draftSpecials, setDraftSpecials] =
    React.useState<SpecialKey[]>(initialSpecials)

  const resetFilters = React.useCallback(() => {
    setQuery('')
    setSort('latest')
    setLocationCategory('전체')
    setStoreCategory('전체')
    setDrinkCategory('전체')
    setPriceCategory('전체')
    setPriceMin(null)
    setPriceMax(null)
    setOpenState('all')
    setSpecials([])
    setDraftQuery('')
    setDraftSort('latest')
    setDraftLocationCategory('전체')
    setDraftStoreCategory('전체')
    setDraftDrinkCategory('전체')
    setDraftPriceCategory('전체')
    setDraftPriceMin(null)
    setDraftPriceMax(null)
    setDraftOpenState('all')
    setDraftSpecials([])
  }, [])

  const toggleDraftSpecial = React.useCallback((key: SpecialKey) => {
    setDraftSpecials((prev) =>
      prev.includes(key) ? prev.filter((v) => v !== key) : [...prev, key],
    )
  }, [])

  const setDraftPriceRange = React.useCallback((range: PriceRange) => {
    const [min, max] = range
    setDraftPriceMin(min)
    setDraftPriceMax(max)
    setDraftPriceCategory(getPriceLabelFromRange(range))
  }, [])

  const applyFilters = React.useCallback(() => {
    setQuery(draftQuery)
    setSort(draftSort)
    setLocationCategory(draftLocationCategory)
    setStoreCategory(draftStoreCategory)
    setDrinkCategory(draftDrinkCategory)
    setPriceCategory(draftPriceCategory)
    setPriceMin(draftPriceMin)
    setPriceMax(draftPriceMax)
    setOpenState(draftOpenState)
    setSpecials(draftSpecials)
  }, [
    draftQuery,
    draftSort,
    draftLocationCategory,
    draftStoreCategory,
    draftDrinkCategory,
    draftPriceCategory,
    draftPriceMin,
    draftPriceMax,
    draftOpenState,
    draftSpecials,
  ])

  const onPageChange = React.useCallback((page: number) => {
    setCurrentPage(page)
  }, [])

  const stores = React.useMemo(() => {
    return mapStoresToCards(storeDocs, { locale })
  }, [storeDocs, locale])

  const hasActiveFilters =
    query.trim().length > 0 ||
    locationCategory !== '전체' ||
    storeCategory !== '전체' ||
    drinkCategory !== '전체' ||
    priceCategory !== '전체' ||
    priceMin != null ||
    priceMax != null ||
    openState !== 'all' ||
    specials.length > 0

  React.useEffect(() => {
    let cancelled = false

    const loadLocationCategories = async () => {
      setIsLocationCategoryLoading(true)
      try {
        const docs = await fetchLocationCategoryTree()
        if (!cancelled) {
          setLocationCategoryOptions(docs)
        }
      } catch (error) {
        console.error('[discovery] location categories fetch failed', error)
        if (!cancelled) {
          setLocationCategoryOptions([])
        }
      } finally {
        if (!cancelled) {
          setIsLocationCategoryLoading(false)
        }
      }
    }

    loadLocationCategories()

    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => {
    const loadStores = async () => {
      setIsLoading(true)
      try {
        console.info('[discovery] fetch start', {
          currentPage,
          sort,
          query: query.trim(),
          locationCategory,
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
          locationCategory,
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
    locationCategory,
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
    locationCategory,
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
      locationCategory,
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
    locationCategory,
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
    sort,
    locationCategory,
    locationCategoryOptions,
    isLocationCategoryLoading,
    storeCategory,
    drinkCategory,
    priceCategory,
    priceMin,
    priceMax,
    openState,
    specials,
    draftQuery,
    setDraftQuery,
    draftSort,
    setDraftSort,
    draftLocationCategory,
    setDraftLocationCategory,
    draftStoreCategory,
    setDraftStoreCategory,
    draftDrinkCategory,
    setDraftDrinkCategory,
    draftPriceCategory,
    setDraftPriceCategory,
    draftPriceMin,
    setDraftPriceMin,
    draftPriceMax,
    setDraftPriceMax,
    draftOpenState,
    setDraftOpenState,
    draftSpecials,
    setDraftSpecials,
    toggleDraftSpecial,
    setDraftPriceRange,
    applyFilters,
    resetFilters,
  }

  return <MainContext.Provider value={value}>{children}</MainContext.Provider>
}
