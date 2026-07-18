'use client'

import * as React from 'react'

import {
  getDiscoverySections,
  getStores,
  type GetStoresResult,
  type GetDiscoverySectionsResult,
} from '@/actions/main.actions'
import { getCurrentFeatureUserAction } from '@/actions/matching.actions'
import { DiscoveryCardFilters } from '@/components/organisms/discovery-card-filters'
import { DiscoveryCardList } from '@/components/organisms/discovery-card-list'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useMainContext } from '@/context/MainContext'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import type { AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'
import { mapStoresToCards } from '@/lib/store-mapper'
import {
  ANONYMOUS_SURVEY_UPDATED_EVENT,
  readAnonymousSurveyDraft,
} from '@/lib/survey-session'

type DiscoveryCardViewProps = {
  locale: AppLocale
}

type SectionBlockProps = {
  description: string
  locale: AppLocale
  loading?: boolean
  sort: string
  stores: ReturnType<typeof mapStoresToCards>
  title: string
}

const EMPTY_SECTIONS: GetDiscoverySectionsResult = {
  latest: {
    currentPage: 1,
    docs: [],
    hasNextPage: false,
    hasPrevPage: false,
    totalDocs: 0,
    totalPages: 1,
  },
  popular: {
    currentPage: 1,
    docs: [],
    hasNextPage: false,
    hasPrevPage: false,
    totalDocs: 0,
    totalPages: 1,
  },
  trending: {
    currentPage: 1,
    docs: [],
    hasNextPage: false,
    hasPrevPage: false,
    totalDocs: 0,
    totalPages: 1,
  },
}

function SectionBlock({
  description,
  locale,
  loading = false,
  sort,
  stores,
  title,
}: SectionBlockProps) {
  if (!loading && stores.length === 0) return null

  return (
    <section className="grid gap-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight md:text-2xl">
          {title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>

      <DiscoveryCardList
        hideEmptyState
        hideFooter
        locale={locale}
        loading={loading}
        sort={sort}
        stores={stores}
        page={1}
        totalPages={1}
        onChangePage={() => {}}
        onResetFilters={() => {}}
      />
    </section>
  )
}

function normalizeMatchVector(value: unknown): Record<string, number> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null

  const out: Record<string, number> = {}
  for (const [key, rawValue] of Object.entries(value)) {
    const normalizedKey = key.trim().toLowerCase()
    const score =
      typeof rawValue === 'number'
        ? rawValue
        : typeof rawValue === 'string'
          ? Number(rawValue)
          : NaN

    if (!normalizedKey || !Number.isFinite(score) || score <= 0) continue
    out[normalizedKey] = Math.max(0, Math.min(1, score))
  }

  return Object.keys(out).length > 0 ? out : null
}

export function DiscoveryCardView(props: DiscoveryCardViewProps) {
  const { locale } = props
  const { t: msg } = useI18n()

  const {
    drinkCategory,
    locationCategory,
    openState,
    priceCategory,
    priceMax,
    priceMin,
    query,
    sort,
    specials,
    storeCategory,
    stores,
    currentPage,
    totalPages,
    onPageChange,
    isLoading,
    resetFilters,
  } = useMainContext()

  const [sections, setSections] =
    React.useState<GetDiscoverySectionsResult>(EMPTY_SECTIONS)
  const [matchedSection, setMatchedSection] = React.useState<GetStoresResult>(
    EMPTY_SECTIONS.latest,
  )
  const [sectionsLoading, setSectionsLoading] = React.useState(false)
  const [matchedLoading, setMatchedLoading] = React.useState(false)
  const [latestLoadingMore, setLatestLoadingMore] = React.useState(false)

  const hasAppliedFilters =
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
    if (hasAppliedFilters) return

    let cancelled = false

    const loadSections = async () => {
      setSectionsLoading(true)
      setMatchedLoading(true)
      try {
        const [result, matchedResult] = await Promise.all([
          getDiscoverySections(),
          getStores(1, 6, 'match'),
        ])
        if (cancelled) return

        setSections(result)
        setMatchedSection(matchedResult)
      } catch (error) {
        console.error('[discovery] sections fetch failed', error)
        if (!cancelled) {
          setSections(EMPTY_SECTIONS)
          setMatchedSection(EMPTY_SECTIONS.latest)
        }
      } finally {
        if (!cancelled) {
          setSectionsLoading(false)
          setMatchedLoading(false)
        }
      }
    }

    loadSections()

    return () => {
      cancelled = true
    }
  }, [hasAppliedFilters])

  React.useEffect(() => {
    if (hasAppliedFilters) return

    let cancelled = false

    const loadMatchedSection = async () => {
      setMatchedLoading(true)
      try {
        const [featureUser] = await Promise.all([getCurrentFeatureUserAction()])
        const anonymousDraft = readAnonymousSurveyDraft({
          surveyType: 'onboarding_preference',
        })
        const matchVector = normalizeMatchVector(
          featureUser?.match_vector ?? anonymousDraft?.match_vector,
        )

        if (!matchVector) {
          if (!cancelled) {
            setMatchedSection(EMPTY_SECTIONS.latest)
          }
          return
        }

        const result = await getStores(1, 6, 'match', {
          matchVector,
        })
        if (!cancelled) {
          setMatchedSection(result)
        }
      } catch (error) {
        console.error('[discovery] matched section fetch failed', error)
        if (!cancelled) {
          setMatchedSection(EMPTY_SECTIONS.latest)
        }
      } finally {
        if (!cancelled) {
          setMatchedLoading(false)
        }
      }
    }

    loadMatchedSection()

    const handleAnonymousSurveyUpdate = () => {
      void loadMatchedSection()
    }

    window.addEventListener(
      ANONYMOUS_SURVEY_UPDATED_EVENT,
      handleAnonymousSurveyUpdate,
    )

    return () => {
      cancelled = true
      window.removeEventListener(
        ANONYMOUS_SURVEY_UPDATED_EVENT,
        handleAnonymousSurveyUpdate,
      )
    }
  }, [hasAppliedFilters])

  const latestLoadMoreRef = useInfiniteScroll({
    enabled: !hasAppliedFilters,
    hasMore: sections.latest.hasNextPage,
    loading: sectionsLoading || latestLoadingMore,
    onLoadMore: React.useCallback(() => {
      const nextPage = sections.latest.currentPage + 1

      setLatestLoadingMore(true)
      void getStores(nextPage, 12, 'latest')
        .then((result) => {
          setSections((prev) => ({
            ...prev,
            latest: {
              ...result,
              docs: [...prev.latest.docs, ...result.docs],
            },
          }))
        })
        .catch((error) => {
          console.error('[discovery] latest infinite scroll failed', error)
        })
        .finally(() => {
          setLatestLoadingMore(false)
        })
    }, [sections.latest.currentPage]),
  })

  const popularCards = React.useMemo(
    () => mapStoresToCards(sections.popular.docs, { locale }),
    [locale, sections.popular.docs],
  )
  const trendingCards = React.useMemo(
    () => mapStoresToCards(sections.trending.docs, { locale }),
    [locale, sections.trending.docs],
  )
  const matchedCards = React.useMemo(
    () => mapStoresToCards(matchedSection.docs, { locale }),
    [locale, matchedSection.docs],
  )
  const latestCards = React.useMemo(
    () => mapStoresToCards(sections.latest.docs, { locale }),
    [locale, sections.latest.docs],
  )
  const hasMatchedCards = matchedCards.some(
    (store) => typeof store.matchScore === 'number' && store.matchScore > 0,
  )

  return (
    <section className="absolute inset-0 z-10 overflow-y-auto pt-16 pb-10">
      <div className="mx-auto w-full max-w-[1200px] px-4 md:px-6">
        <div className="mb-4 flex flex-col gap-3">
          <div className="max-w-3xl">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              {msg('discovery.cardView.title')}
            </h1>
            {!hasAppliedFilters ? (
              <div className="mt-3">
                <Badge className="bg-slate-900 text-white shadow-sm dark:bg-amber-500 dark:text-stone-950">
                  큐레이션 모드
                </Badge>
              </div>
            ) : null}
            <p className="mt-2 text-sm text-muted-foreground md:text-base">
              {msg('discovery.cardView.description')}
            </p>
          </div>

          <DiscoveryCardFilters />
        </div>

        {hasAppliedFilters ? (
          <DiscoveryCardList
            locale={locale}
            loading={isLoading}
            sort={sort}
            stores={stores}
            page={currentPage}
            totalPages={totalPages}
            onChangePage={onPageChange}
            onResetFilters={resetFilters}
          />
        ) : sectionsLoading ? (
          <DiscoveryCardList
            hideEmptyState
            hideFooter
            locale={locale}
            loading
            sort="latest"
            stores={[]}
            page={1}
            totalPages={1}
            onChangePage={() => {}}
            onResetFilters={() => {}}
          />
        ) : (
          <div className="grid gap-10 mt-10">
            <SectionBlock
              locale={locale}
              sort="match"
              title="나와 매칭 된 매장"
              description="내 취향 신호를 바탕으로 우선 추천되는 매장입니다."
              stores={hasMatchedCards ? matchedCards : []}
              loading={matchedLoading && !hasMatchedCards}
            />
            <SectionBlock
              locale={locale}
              sort="popular"
              title="인기 매장"
              description="지금 가장 주목받는 매장을 먼저 확인하세요."
              stores={popularCards}
            />
            <SectionBlock
              locale={locale}
              sort="trending"
              title="현재 인기 상승 중"
              description="최근 조회 추세가 빠르게 오르는 매장입니다."
              stores={trendingCards}
            />
            <SectionBlock
              locale={locale}
              sort="latest"
              title="최근 업데이트"
              description="최근 정보가 갱신된 매장을 모았습니다."
              stores={latestCards}
            />
            {latestCards.length > 0 ? (
              <div
                ref={latestLoadMoreRef}
                className="flex min-h-12 items-center justify-center text-sm text-muted-foreground"
              >
                {latestLoadingMore
                  ? '최근 업데이트 매장을 더 불러오는 중입니다.'
                  : sections.latest.hasNextPage
                    ? '아래로 스크롤하면 더 불러옵니다.'
                    : '마지막 매장까지 확인했습니다.'}
              </div>
            ) : null}

            {popularCards.length === 0 &&
            trendingCards.length === 0 &&
            latestCards.length === 0 ? (
              <Card className="border border-border/60 bg-white/92 shadow-sm dark:bg-card/55 dark:shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
                <CardContent className="p-6 text-sm text-muted-foreground">
                  노출할 섹션 데이터가 없습니다.
                </CardContent>
              </Card>
            ) : null}
          </div>
        )}
      </div>
    </section>
  )
}
