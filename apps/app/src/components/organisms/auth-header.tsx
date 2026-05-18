'use client'

import Link from 'next/link'
import { Globe, LogIn, UserPlus } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { locales, type AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'

const localeLabel: Record<AppLocale, string> = {
  ko: '한국어',
  ja: '日本語',
  en: 'English',
}

export function AuthHeader() {
  const t = useTranslations('auth.common')
  const { locale, setLocale } = useI18n()

  return (
    <header className="relative z-10 w-full border-b border-border/70 bg-card/70 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-4">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
          <Globe className="h-4 w-4 text-secondary" />
          <span>Toku Toku</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-background/70 px-3 text-xs font-semibold text-foreground transition hover:bg-card"
          >
            <LogIn className="h-4 w-4 text-secondary" />
            <span>{t('login')}</span>
          </Link>
          <Link
            href="/signup"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-background/70 px-3 text-xs font-semibold text-foreground transition hover:bg-card"
          >
            <UserPlus className="h-4 w-4 text-secondary" />
            <span>{t('signup')}</span>
          </Link>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-border bg-background/70 p-1">
          <span className="inline-flex items-center gap-1 px-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            <Globe className="h-3.5 w-3.5" />
            {t('language')}
          </span>
          {locales.map((nextLocale) => (
            <button
              key={nextLocale}
              type="button"
              onClick={() => setLocale(nextLocale)}
              aria-pressed={locale === nextLocale}
              className={[
                'h-8 rounded-lg px-2.5 text-xs font-semibold transition',
                locale === nextLocale
                  ? 'bg-primary text-primary-foreground'
                  : 'text-foreground hover:bg-card',
              ].join(' ')}
            >
              {localeLabel[nextLocale]}
            </button>
          ))}
        </div>
      </div>
    </header>
  )
}
