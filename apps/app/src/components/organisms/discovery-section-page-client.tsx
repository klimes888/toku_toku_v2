'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowLeft, Globe, Moon, Sun, UtensilsCrossed } from 'lucide-react'
import { useTheme } from 'next-themes'

import { getStores, type GetStoresResult } from '@/actions/main.actions'
import { getCurrentFeatureUserAction } from '@/actions/matching.actions'
import { AccountMenu } from '@/components/organisms/account-menu'
import { DiscoveryCardList } from '@/components/organisms/discovery-card-list'
import { AppHeader } from '@/components/organisms/app-header'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import type { AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'
import { mapStoresToCards } from '@/lib/store-mapper'
import { useInfiniteScroll } from '@/hooks/use-infinite-scroll'
import {
  getDiscoverySectionThemeConfig,
  type DiscoverySectionTheme,
} from '@/lib/discovery-section'
import { normalizeMatchVector } from '@/lib/discovery-match-vector'
import {
  ANONYMOUS_SURVEY_UPDATED_EVENT,
  readAnonymousSurveyDraft,
} from '@/lib/survey-session'

const PAGE_SIZE = 18

const EMPTY_RESULT: GetStoresResult = {
  currentPage: 1,
  docs: [],
  hasNextPage: false,
  hasPrevPage: false,
  totalDocs: 0,
  totalPages: 1,
}

const localeLabel: Record<AppLocale, string> = {
  ko: '한국어',
  ja: '日本語',
  en: 'English',
}

type DiscoverySectionPageClientProps = {
  theme: DiscoverySectionTheme
}

export function DiscoverySectionPageClient({
  theme,
}: DiscoverySectionPageClientProps) {
  const { locale, setLocale } = useI18n()
  const { resolvedTheme, theme: themeName, setTheme } = useTheme()
  const [isMounted, setIsMounted] = React.useState(false)
  const [result, setResult] = React.useState<GetStoresResult>(EMPTY_RESULT)
  const [loading, setLoading] = React.useState(true)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [matchVector, setMatchVector] = React.useState<Record<string, number> | null>(
    null,
  )
  const [matchVectorReady, setMatchVectorReady] = React.useState(theme !== 'match')

  const section = React.useMemo(
    () => getDiscoverySectionThemeConfig(theme, locale),
    [locale, theme],
  )
  const activeTheme = resolvedTheme ?? themeName ?? 'system'

  React.useEffect(() => {
    setIsMounted(true)
  }, [])

  React.useEffect(() => {
    if (theme !== 'match') {
      setMatchVector(null)
      setMatchVectorReady(true)
      return
    }

    let cancelled = false

    const loadMatchVector = async () => {
      setMatchVectorReady(false)
      try {
        const [featureUser] = await Promise.all([getCurrentFeatureUserAction()])
        const anonymousDraft = readAnonymousSurveyDraft({
          surveyType: 'onboarding_preference',
        })
        const nextVector = normalizeMatchVector(
          featureUser?.match_vector ?? anonymousDraft?.match_vector,
        )
        if (cancelled) return
        setMatchVector(nextVector)
      } catch (error) {
        console.error('[discovery-section] match vector fetch failed', error)
        if (!cancelled) {
          setMatchVector(null)
        }
      } finally {
        if (!cancelled) {
          setMatchVectorReady(true)
        }
      }
    }

    loadMatchVector()

    const handleAnonymousSurveyUpdate = () => {
      void loadMatchVector()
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
  }, [theme])

  React.useEffect(() => {
    let cancelled = false

    const load = async () => {
      if (theme === 'match' && !matchVectorReady) return
      if (theme === 'match' && !matchVector) {
        setResult(EMPTY_RESULT)
        setLoading(false)
        setLoadingMore(false)
        return
      }

      setLoading(true)
      setLoadingMore(false)

      try {
        const nextResult = await getStores(1, PAGE_SIZE, section.sort, {
          matchVector: theme === 'match' ? matchVector : undefined,
        })
        if (cancelled) return
        setResult(nextResult)
      } catch (error) {
        console.error('[discovery-section] fetch failed', error)
        if (!cancelled) {
          setResult(EMPTY_RESULT)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [matchVector, matchVectorReady, section.sort, theme])

  const handleLoadMore = React.useCallback(async () => {
    if (loading || loadingMore || !result.hasNextPage) return
    if (theme === 'match' && !matchVector) return

    const nextPage = result.currentPage + 1
    setLoadingMore(true)

    try {
      const nextResult = await getStores(nextPage, PAGE_SIZE, section.sort, {
        matchVector: theme === 'match' ? matchVector : undefined,
      })

      setResult((prev) => ({
        ...nextResult,
        docs: [...prev.docs, ...nextResult.docs],
      }))
    } catch (error) {
      console.error('[discovery-section] infinite scroll failed', error)
    } finally {
      setLoadingMore(false)
    }
  }, [
    loading,
    loadingMore,
    matchVector,
    result.currentPage,
    result.hasNextPage,
    section.sort,
    theme,
  ])

  const showMatchHint = theme === 'match' && matchVectorReady && !matchVector

  const loadMoreRef = useInfiniteScroll({
    enabled: !showMatchHint,
    hasMore: result.hasNextPage,
    loading: loading || loadingMore,
    onLoadMore: handleLoadMore,
  })

  const cards = React.useMemo(
    () => mapStoresToCards(result.docs, { locale }),
    [locale, result.docs],
  )

  return (
    <main className="min-h-screen bg-background text-foreground">
      <AppHeader
        variant="store"
        containerClassName="max-w-[1200px]"
        left={
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-background/65 px-2 text-xs font-semibold text-foreground transition hover:bg-card/55 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring dark:bg-card/35 dark:hover:bg-card/55"
            >
              <ArrowLeft className="h-4 w-4 text-secondary" />
              <span className="hidden sm:inline">홈으로</span>
            </Link>

            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground"
            >
              <UtensilsCrossed className="h-4 w-4 text-primary" />
              <span>Toku Toku</span>
            </Link>
          </div>
        }
        right={
          <>
            <button
              type="button"
              onClick={() => setTheme(activeTheme === 'dark' ? 'light' : 'dark')}
              aria-label="테마 전환"
              disabled={!isMounted}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-background/65 text-foreground transition hover:bg-card/55 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring dark:bg-card/35 dark:hover:bg-card/55"
            >
              {isMounted && activeTheme === 'dark' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>

            <div className="flex items-center gap-1 rounded-2xl border border-border bg-background/65 p-1 dark:bg-card/35">
              <span className="hidden items-center gap-1 px-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase md:inline-flex">
                <Globe className="h-3.5 w-3.5" />
                언어
              </span>
              {(Object.keys(localeLabel) as AppLocale[]).map((nextLocale) => (
                <button
                  key={nextLocale}
                  type="button"
                  onClick={() => setLocale(nextLocale)}
                  aria-pressed={locale === nextLocale}
                  className={[
                    'h-8 rounded-xl px-2.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring',
                    locale === nextLocale
                      ? 'bg-primary text-primary-foreground shadow-[0_0_0_1px_var(--color-primary)]'
                      : 'text-foreground hover:bg-card/55 dark:hover:bg-card/55',
                  ].join(' ')}
                >
                  {localeLabel[nextLocale]}
                </button>
              ))}
            </div>

            <AccountMenu triggerClassName="h-9 w-9 px-0" />
          </>
        }
      />

      <section className="mx-auto w-full max-w-[1200px] px-4 pb-16 pt-6 md:px-6 md:pt-8">
        <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl">
            <Badge className="bg-slate-900 text-white shadow-sm dark:bg-amber-500 dark:text-stone-950">
              더보기
            </Badge>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight md:text-3xl">
              {section.title}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground md:text-base">
              {section.description}
            </p>
          </div>

          <div className="text-sm text-muted-foreground">
            총 {result.totalDocs.toLocaleString()}개
          </div>
        </div>

        {showMatchHint ? (
          <Card className="border border-border/60 bg-white/92 shadow-sm dark:bg-card/55 dark:shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
            <CardContent className="p-6">
              <p className="text-sm text-muted-foreground">
                매칭 매장을 보려면 취향 설문이 필요합니다.
              </p>
            </CardContent>
          </Card>
        ) : (
          <DiscoveryCardList
            disablePageScrollOnChange
            locale={locale}
            loading={loading}
            sort={section.sort}
            stores={cards}
            page={result.currentPage || 1}
            totalPages={result.totalPages || 1}
            onChangePage={() => {}}
            onResetFilters={() => {}}
            hideFooter
          />
        )}

        {!showMatchHint ? (
          <div
            ref={loadMoreRef}
            className="mt-8 flex min-h-12 items-center justify-center"
          >
            {loadingMore ? (
              <div className="rounded-xl border border-border bg-card/55 px-4 py-2 text-xs font-semibold text-muted-foreground">
                더 불러오는 중...
              </div>
            ) : result.hasNextPage ? (
              <div className="h-8 w-full" aria-hidden="true" />
            ) : cards.length > 0 ? (
              <div className="rounded-xl border border-border bg-card/45 px-4 py-2 text-xs text-muted-foreground">
                마지막 매장입니다.
              </div>
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  )
}
