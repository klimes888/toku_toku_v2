'use client'

import type { AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'
import { useMainContext } from '@/context/MainContext'
import { DiscoveryCardFilters } from '@/components/organisms/discovery-card-filters'
import { DiscoveryCardList } from '@/components/organisms/discovery-card-list'
import { Badge } from '@/components/ui/badge'

type DiscoveryCardViewProps = {
  locale: AppLocale
}

export function DiscoveryCardView(props: DiscoveryCardViewProps) {
  const { locale } = props
  const { t: msg } = useI18n()

  const {
    stores,
    sort,
    currentPage,
    totalPages,
    onPageChange,
    isLoading,
    resetFilters,
  } = useMainContext()

  return (
    <section className="absolute inset-0 z-10 overflow-y-auto pt-16 pb-10">
      <div className="mx-auto w-full max-w-[1200px] px-4 md:px-6">
        <div className="mb-4 flex flex-col gap-3">
          <div className="max-w-3xl">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              {msg('discovery.cardView.title')}
            </h1>
            {sort === 'popular' ? (
              <div className="mt-3">
                <Badge className="bg-amber-500 text-stone-950">
                  인기순 모드
                </Badge>
              </div>
            ) : null}
            <p className="mt-2 text-sm text-muted-foreground md:text-base">
              {msg('discovery.cardView.description')}
            </p>
          </div>

          <DiscoveryCardFilters />
        </div>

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
      </div>
    </section>
  )
}
