'use client'

import Link from 'next/link'
import { ChevronLeft, Globe, UserCircle2, UtensilsCrossed } from 'lucide-react'

import { locales, type AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'

const localeLabel: Record<AppLocale, string> = {
  ko: '한국어',
  ja: '日本語',
  en: 'English',
}

export function StoreDetailTopHeader() {
  const { locale, setLocale } = useI18n()

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border bg-[rgba(14,14,16,0.78)] backdrop-blur-sm">
      <div className="mx-auto flex h-14 w-full max-w-[960px] items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-card/35 px-2 text-xs font-semibold text-foreground transition hover:bg-card/55 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
            aria-label="메인으로"
          >
            <ChevronLeft className="h-4 w-4 text-secondary" />
            <span className="hidden sm:inline">지도</span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground"
          >
            <UtensilsCrossed className="h-4 w-4 text-primary" />
            <span>Toku Toku</span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-2xl border border-border bg-card/35 p-1">
            <span className="hidden items-center gap-1 px-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase md:inline-flex">
              <Globe className="h-3.5 w-3.5" />
              Lang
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

          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card/35 text-foreground transition hover:bg-card/55 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
            aria-label="계정"
          >
            <UserCircle2 className="h-4 w-4 text-secondary" />
          </button>
        </div>
      </div>
    </header>
  )
}

