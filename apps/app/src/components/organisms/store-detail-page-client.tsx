'use client'

import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

import type { AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'
import { useAuthContext } from '@/context/AuthContext'
import {
  useStoreViewEventTracker,
  type StoreViewTrackerContentType,
  type StoreViewTrackerTab,
} from '@/hooks/use-store-view-event-tracker'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { StoreDetailTopHeader } from '@/components/organisms/store-detail-top-header'
import { StoreDetailHeader } from '@/components/organisms/store-detail-header'
import { StoreDetailInfoTab } from '@/components/organisms/store-detail-info-tab'
import { StoreDetailMenuTab } from '@/components/organisms/store-detail-menu-tab'
import { StoreDetailReviewsTab } from '@/components/organisms/store-detail-reviews-tab'
import { StoreDetailPhotosTab } from '@/components/organisms/store-detail-photos-tab'
import { StoreDetailMatchingTab } from '@/components/organisms/store-detail-matching-tab'
import { getCurrentFeatureUserAction } from '@/actions/matching.actions'
import { buildStoreDetailMatchingModel } from '@/lib/store-detail-matching-mapper'
import type { FeatureUser, Store } from '@/types/api'
import { buildStoreDetailPageData } from '@/lib/store-detail-mapper'

const TAB_KEYS = ['details', 'menu', 'reviews', 'photos', 'matching'] as const
type TabKey = (typeof TAB_KEYS)[number]

function isTabKey(value: string | null): value is TabKey {
  return value != null && (TAB_KEYS as readonly string[]).includes(value)
}

function toTrackerTab(tab: TabKey): StoreViewTrackerTab | null {
  if (tab === 'details') return 'details'
  if (tab === 'menu') return 'menu'
  if (tab === 'reviews') return 'review'
  if (tab === 'photos') return 'photo'
  return null
}

export function StoreDetailPageClient({
  store,
  locale,
}: {
  locale?: AppLocale
  store: Store
}) {
  const { locale: ctxLocale, t: msg } = useI18n()
  const { status: authStatus } = useAuthContext()
  const effectiveLocale = locale || ctxLocale
  const router = useRouter()
  const searchParams = useSearchParams()
  const [currentFeatureUser, setCurrentFeatureUser] =
    React.useState<FeatureUser | null>(null)

  const data = React.useMemo(
    () => buildStoreDetailPageData(store, effectiveLocale),
    [effectiveLocale, store],
  )
  const tabParam = searchParams.get('tab')
  const activeTab: TabKey = isTabKey(tabParam) ? tabParam : 'details'
  const tracker = useStoreViewEventTracker({
    storeId: String(data.store.id),
    initialMetadata: {
      source: 'store-detail-page',
    },
  })

  const setActiveTab = React.useCallback(
    (next: TabKey) => {
      const nextParams = new URLSearchParams(searchParams.toString())
      nextParams.set('tab', next)
      const qs = nextParams.toString()
      router.replace(qs ? `?${qs}` : '?', { scroll: false })
    },
    [router, searchParams],
  )

  React.useEffect(() => {
    let cancelled = false

    if (authStatus !== 'authenticated') {
      setCurrentFeatureUser(null)
      return
    }

    ;(async () => {
      const featureUser = await getCurrentFeatureUserAction()
      if (cancelled) return
      setCurrentFeatureUser(featureUser)
    })()

    return () => {
      cancelled = true
    }
  }, [authStatus])

  const matchingModel = React.useMemo(
    () =>
      buildStoreDetailMatchingModel({
        featureUser: currentFeatureUser,
        isLoggedIn: authStatus === 'authenticated',
        locale: effectiveLocale,
        store,
      }),
    [authStatus, currentFeatureUser, effectiveLocale, store],
  )

  React.useEffect(() => {
    const trackerTab = toTrackerTab(activeTab)
    if (!trackerTab) return
    tracker.recordTabInteraction(trackerTab)
  }, [activeTab, tracker.recordTabInteraction])

  const handleTrackContentInteraction = React.useCallback(
    (type: StoreViewTrackerContentType, payload?: Record<string, unknown>) => {
      tracker.recordContentInteraction(type, payload)
    },
    [tracker.recordContentInteraction],
  )

  return (
    <main className="min-h-screen bg-background text-[16px] leading-relaxed text-foreground [&_.text-muted-foreground]:text-foreground/78 [&_.text-xs]:text-[13px] [&_.text-sm]:text-[15px] [&_.text-base]:text-[17px] [&_.text-lg]:text-[18px]">
      <div className="relative">
        <StoreDetailTopHeader />
        <StoreDetailHeader locale={effectiveLocale} store={data.store} />

        <section className="mx-auto w-full max-w-[960px] px-4 pb-20 md:px-6">
          <Tabs
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as TabKey)}
            className="w-full"
          >
            <div className="sticky top-14 z-20 -mx-4 border-b border-border/60 bg-background/92 px-4 py-3 backdrop-blur-sm dark:bg-[rgba(14,14,16,0.78)] md:-mx-6 md:px-6">
              <TabsList className="h-12 w-full justify-start overflow-x-auto">
                <TabsTrigger
                  value="details"
                  className="px-3 text-[15px] font-semibold"
                >
                  {msg('store.detail.tabs.details')}
                </TabsTrigger>
                <TabsTrigger
                  value="menu"
                  className="px-3 text-[15px] font-semibold"
                >
                  {msg('store.detail.tabs.menu')}
                </TabsTrigger>
                <TabsTrigger
                  value="reviews"
                  className="px-3 text-[15px] font-semibold"
                >
                  {msg('store.detail.tabs.reviews')}
                </TabsTrigger>
                <TabsTrigger
                  value="photos"
                  className="px-3 text-[15px] font-semibold"
                >
                  {msg('store.detail.tabs.photos')}
                </TabsTrigger>
                <TabsTrigger
                  value="matching"
                  className="px-3 text-[15px] font-semibold"
                >
                  {msg('store.detail.tabs.matching')}
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="details" className="mt-4">
              <StoreDetailInfoTab
                locale={effectiveLocale}
                store={data.info}
                onTrackContentInteraction={handleTrackContentInteraction}
              />
            </TabsContent>

            <TabsContent value="menu" className="mt-4">
              <StoreDetailMenuTab
                storeId={data.store.id}
                locale={effectiveLocale}
                onTrackContentInteraction={handleTrackContentInteraction}
              />
            </TabsContent>

            <TabsContent value="reviews" className="mt-4">
              <StoreDetailReviewsTab
                storeId={data.store.id}
                initialReviews={data.reviews}
                reviewRatingSnapshot={data.store.review_rating_snapshot}
                pageSize={5}
                onTrackContentInteraction={handleTrackContentInteraction}
              />
            </TabsContent>

            <TabsContent value="photos" className="mt-4">
              <StoreDetailPhotosTab
                locale={effectiveLocale}
                storeId={data.store.id}
                photos={data.photos}
                pageSize={12}
                onTrackContentInteraction={handleTrackContentInteraction}
              />
            </TabsContent>

            <TabsContent value="matching" className="mt-4">
              <StoreDetailMatchingTab
                locale={effectiveLocale}
                model={matchingModel}
              />
            </TabsContent>
          </Tabs>
        </section>
      </div>
    </main>
  )
}
