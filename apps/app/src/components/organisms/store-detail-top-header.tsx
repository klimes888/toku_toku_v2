'use client'

import Link from 'next/link'
import { ChevronLeft, Globe, UtensilsCrossed } from 'lucide-react'

import { locales, type AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'
import { AccountMenu } from '@/components/organisms/account-menu'
import { AppHeader } from '@/components/organisms/app-header'

const localeLabel: Record<AppLocale, string> = {
  ko: '한국어',
  ja: '日本語',
  en: 'English',
}

export function StoreDetailTopHeader() {
  const { locale, setLocale, t } = useI18n()

  return (
    <AppHeader
      variant="store"
      left={
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-card/35 px-2 text-xs font-semibold text-foreground transition hover:bg-card/55 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
            aria-label={t('store.detail.topHeader.backToMap')}
          >
            <ChevronLeft className="h-4 w-4 text-secondary" />
            <span className="hidden sm:inline">
              {t('store.detail.topHeader.backToMap')}
            </span>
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
          <div className="flex items-center gap-1 rounded-2xl border border-border bg-card/35 p-1">
            <span className="hidden items-center gap-1 px-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase md:inline-flex">
              <Globe className="h-3.5 w-3.5" />
              {t('store.detail.topHeader.language')}
            </span>
            {locales.map((nextLocale) => (
              <button
                key={nextLocale}
                type="button"
                onClick={() => setLocale(nextLocale)}
                aria-pressed={locale === nextLocale}
                className={[
                  'h-8 rounded-xl px-2.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring',
                  locale === nextLocale
                    ? 'bg-primary text-primary-foreground shadow-[0_0_0_1px_var(--color-primary)]'
                    : 'text-foreground hover:bg-card/55',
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
  )
}
