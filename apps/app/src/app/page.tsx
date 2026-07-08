import { getStores } from '@/actions/main.actions'
import { DiscoveryPageClient } from '@/components/organisms/discovery-page-client'
import {
  normalizeSpecials,
  type OpenState,
  type SpecialKey,
} from '@/components/organisms/discovery-filter-data'
import type { GetStoresResult } from '@/actions/main.actions'

export const dynamic = 'force-dynamic'

const EMPTY_INITIAL_DATA: GetStoresResult = {
  docs: [],
  totalDocs: 0,
  totalPages: 0,
  currentPage: 1,
  hasNextPage: false,
  hasPrevPage: false,
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined

  const viewRaw = resolvedSearchParams?.view
  const initialViewMode: 'card' | 'map' =
    viewRaw === 'card' || viewRaw === 'map' ? viewRaw : 'map'
  const queryRaw = resolvedSearchParams?.q
  const query = typeof queryRaw === 'string' ? queryRaw : ''
  const sortRaw = resolvedSearchParams?.sort
  const sort = typeof sortRaw === 'string' ? sortRaw : 'latest'
  const locationCategory =
    typeof resolvedSearchParams?.location === 'string'
      ? resolvedSearchParams.location
      : '전체'
  const storeCategory =
    typeof resolvedSearchParams?.storeCategory === 'string'
      ? resolvedSearchParams.storeCategory
      : '전체'
  const drinkCategory =
    typeof resolvedSearchParams?.drink === 'string'
      ? resolvedSearchParams.drink
      : '전체'
  const priceCategory =
    typeof resolvedSearchParams?.price === 'string'
      ? resolvedSearchParams.price
      : '전체'
  const priceMinRaw = resolvedSearchParams?.priceMin
  const priceMaxRaw = resolvedSearchParams?.priceMax
  const priceMin =
    typeof priceMinRaw === 'string' && Number.isFinite(Number(priceMinRaw))
      ? Number(priceMinRaw)
      : null
  const priceMax =
    typeof priceMaxRaw === 'string' && Number.isFinite(Number(priceMaxRaw))
      ? Number(priceMaxRaw)
      : null
  const openStateRaw = resolvedSearchParams?.open
  const openState: OpenState =
    openStateRaw === 'open' || openStateRaw === 'closed' ? openStateRaw : 'all'
  const specials = normalizeSpecials(
    typeof resolvedSearchParams?.special === 'string'
      ? resolvedSearchParams.special
      : null,
  ) as SpecialKey[]
  let initialData = EMPTY_INITIAL_DATA
  try {
    initialData = await getStores(1, 20, sort, {
      query,
      locationCategory,
      storeCategory,
      drinkCategory,
      priceCategory,
      priceMin,
      priceMax,
      openState,
      specials,
    })
  } catch (error) {
    console.error('[discovery] initial fetch failed', error)
  }

  return (
    <DiscoveryPageClient
      initialData={initialData}
      initialViewMode={initialViewMode}
      initialQuery={query}
      initialSort={sort}
      initialLocationCategory={locationCategory}
      initialStoreCategory={storeCategory}
      initialDrinkCategory={drinkCategory}
      initialPriceCategory={priceCategory}
      initialPriceMin={priceMin}
      initialPriceMax={priceMax}
      initialOpenState={openState}
      initialSpecials={specials}
    />
  )
}
