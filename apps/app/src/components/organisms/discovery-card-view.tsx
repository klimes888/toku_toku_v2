'use client'

import * as React from 'react'

import type { AppLocale } from '@/i18n/locales'
import type { OpenState, SpecialKey } from '@/components/organisms/discovery-filter-data'
import {
  DiscoveryCardFilters,
  type DiscoveryCardFiltersDraft,
} from '@/components/organisms/discovery-card-filters'
import {
  DiscoveryCardList,
  DUMMY_STORES,
  type StoreCard,
} from '@/components/organisms/discovery-card-list'

type DiscoveryCardViewProps = {
  locale: AppLocale
  query: string
  onChangeQuery: (next: string) => void
  soloLevelEnabled: boolean
  onToggleSoloLevelEnabled: (next: boolean) => void
  soloLevel: number
  onChangeSoloLevel: (next: number) => void
  talkFreedomEnabled: boolean
  onToggleTalkFreedomEnabled: (next: boolean) => void
  talkFreedom: number
  onChangeTalkFreedom: (next: number) => void
  localVibeEnabled: boolean
  onToggleLocalVibeEnabled: (next: boolean) => void
  localVibe: number
  onChangeLocalVibe: (next: number) => void
  storeCategory: string
  onChangeStoreCategory: (next: string) => void
  drinkCategory: string
  onChangeDrinkCategory: (next: string) => void
  priceCategory: string
  onChangePriceCategory: (next: string) => void
  openState: OpenState
  onChangeOpenState: (next: OpenState) => void
  specials: SpecialKey[]
  onToggleSpecial: (key: SpecialKey) => void
  onResetFilters: () => void
}

function filterStores(
  stores: StoreCard[],
  opts: {
    query: string
    storeCategory: string
    drinkCategory: string
    priceCategory: string
    openState: OpenState
    soloLevelEnabled: boolean
    soloLevel: number
    talkFreedomEnabled: boolean
    talkFreedom: number
    localVibeEnabled: boolean
    localVibe: number
    specials: SpecialKey[]
  },
): StoreCard[] {
  const q = opts.query.trim().toLowerCase()

  return stores.filter((s) => {
    if (q) {
      const hay = [
        s.name.ko,
        s.name.ja,
        s.name.en,
        s.tags.join(' '),
        s.reason,
        s.region,
        s.area,
      ]
        .join(' ')
        .toLowerCase()
      if (!hay.includes(q)) return false
    }
    if (opts.storeCategory !== '전체' && s.storeCategory !== opts.storeCategory)
      return false
    if (opts.drinkCategory !== '전체' && s.drinkCategory !== opts.drinkCategory)
      return false
    if (opts.priceCategory !== '전체' && s.priceCategory !== opts.priceCategory)
      return false
    if (opts.openState !== 'all' && s.openState !== opts.openState) return false
    if (opts.soloLevelEnabled && s.solo < opts.soloLevel) return false
    if (opts.talkFreedomEnabled && s.talk < opts.talkFreedom) return false
    if (opts.localVibeEnabled && s.local < opts.localVibe) return false
    if (opts.specials.length && !opts.specials.every((k) => s.special.includes(k)))
      return false
    return true
  })
}

export function DiscoveryCardView(props: DiscoveryCardViewProps) {
  const {
    locale,
    query,
    onChangeQuery,
    soloLevelEnabled,
    onToggleSoloLevelEnabled,
    soloLevel,
    onChangeSoloLevel,
    talkFreedomEnabled,
    onToggleTalkFreedomEnabled,
    talkFreedom,
    onChangeTalkFreedom,
    localVibeEnabled,
    onToggleLocalVibeEnabled,
    localVibe,
    onChangeLocalVibe,
    storeCategory,
    onChangeStoreCategory,
    drinkCategory,
    onChangeDrinkCategory,
    priceCategory,
    onChangePriceCategory,
    openState,
    onChangeOpenState,
    specials,
    onToggleSpecial,
    onResetFilters,
  } = props

  const [loading, setLoading] = React.useState(true)
  const [page, setPage] = React.useState(1)
  const pageSize = 8

  // Draft state is edited freely, but only applied when pressing "검색".
  const [draft, setDraft] = React.useState<DiscoveryCardFiltersDraft>(() => ({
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
  }))

  React.useEffect(() => {
    setDraft({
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
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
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
    specials.join(','),
  ])

  const filtered = React.useMemo(() => {
    return filterStores(DUMMY_STORES, {
      query,
      storeCategory,
      drinkCategory,
      priceCategory,
      openState,
      soloLevelEnabled,
      soloLevel,
      talkFreedomEnabled,
      talkFreedom,
      localVibeEnabled,
      localVibe,
      specials,
    })
  }, [
    query,
    storeCategory,
    drinkCategory,
    priceCategory,
    openState,
    soloLevelEnabled,
    soloLevel,
    talkFreedomEnabled,
    talkFreedom,
    localVibeEnabled,
    localVibe,
    specials,
  ])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const start = (page - 1) * pageSize
  const paged = filtered.slice(start, start + pageSize)

  React.useEffect(() => {
    setLoading(true)
    const id = window.setTimeout(() => setLoading(false), 520)
    return () => window.clearTimeout(id)
  }, [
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
    specials.join(','),
    page,
  ])

  React.useEffect(() => {
    setPage(1)
  }, [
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
    specials.join(','),
  ])

  const applyDraft = () => {
    // Apply to parent state (URL sync happens there).
    onChangeQuery(draft.query)
    onToggleSoloLevelEnabled(draft.soloLevelEnabled)
    onChangeSoloLevel(draft.soloLevel)
    onToggleTalkFreedomEnabled(draft.talkFreedomEnabled)
    onChangeTalkFreedom(draft.talkFreedom)
    onToggleLocalVibeEnabled(draft.localVibeEnabled)
    onChangeLocalVibe(draft.localVibe)
    onChangeStoreCategory(draft.storeCategory)
    onChangeDrinkCategory(draft.drinkCategory)
    onChangePriceCategory(draft.priceCategory)
    onChangeOpenState(draft.openState)

    // parent uses toggle API, so diff and toggle.
    const currentSet = new Set(specials)
    const nextSet = new Set(draft.specials)
    for (const key of new Set([...currentSet, ...nextSet])) {
      const hasCurrent = currentSet.has(key)
      const hasNext = nextSet.has(key)
      if (hasCurrent !== hasNext) onToggleSpecial(key)
    }
  }

  const resetAndApply = () => {
    onResetFilters()
    setDraft({
      query: '',
      soloLevelEnabled: false,
      soloLevel: 3,
      talkFreedomEnabled: false,
      talkFreedom: 3,
      localVibeEnabled: false,
      localVibe: 3,
      storeCategory: '전체',
      drinkCategory: '전체',
      priceCategory: '전체',
      openState: 'all',
      specials: [],
    })
  }

  return (
    <section className="absolute inset-0 z-10 overflow-y-auto pt-16 pb-10">
      <div className="mx-auto w-full max-w-[1200px] px-4 md:px-6">
        <div className="mb-4 flex flex-col gap-3">
          <div className="max-w-3xl">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              오늘은 어떤 술자리를 찾나요?
            </h1>
            <p className="mt-2 text-sm text-muted-foreground md:text-base">
              목적과 분위기를 먼저 고르면, 취향에 맞는 이자카야가 더 빠르게
              보여요.
            </p>
          </div>

          <DiscoveryCardFilters
            draft={draft}
            onChange={setDraft}
            onApply={applyDraft}
            onReset={resetAndApply}
          />
        </div>

        <DiscoveryCardList
          locale={locale}
          loading={loading}
          stores={paged as StoreCard[]}
          page={page}
          totalPages={totalPages}
          onChangePage={setPage}
          onResetFilters={resetAndApply}
        />
      </div>
    </section>
  )
}

