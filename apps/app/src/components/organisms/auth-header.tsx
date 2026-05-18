'use client'

import Link from 'next/link'
import { Globe, LogIn, MoonStar, UserCircle2, UserPlus } from 'lucide-react'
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
    <header className="relative z-10 w-full border-b border-border/70 bg-card/55 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-4 md:px-10">
        <Link href="/" className="inline-flex items-center gap-2.5 text-sm font-semibold text-foreground">
          <Globe className="h-4 w-4 text-secondary" />
          <span>Toku Toku</span>
        </Link>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 md:flex">
            <Link
              href="/login"
              className="inline-flex h-10 items-center gap-2 rounded-2xl border border-border bg-background/65 px-4 text-xs font-semibold text-foreground transition hover:bg-card"
            >
              <LogIn className="h-4 w-4 text-secondary" />
              <span>{t('login')}</span>
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-10 items-center gap-2 rounded-2xl border border-border bg-background/65 px-4 text-xs font-semibold text-foreground transition hover:bg-card"
            >
              <UserPlus className="h-4 w-4 text-secondary" />
              <span>{t('signup')}</span>
            </Link>
          </div>

          <button
            type="button"
            aria-pressed
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-border bg-background/65 px-3 text-xs font-semibold text-foreground transition hover:bg-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
          >
            <MoonStar className="h-4 w-4 text-secondary" />
            <span className="hidden sm:inline">{t('theme')}</span>
          </button>
          <button
            type="button"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-border bg-background/65 px-3 text-xs font-semibold text-foreground transition hover:bg-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
          >
            <UserCircle2 className="h-4 w-4 text-secondary" />
            <span className="hidden sm:inline">{t('account')}</span>
          </button>

          <div className="flex items-center gap-2 rounded-2xl border border-border bg-background/65 p-1">
            <span className="hidden items-center gap-1 px-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase lg:inline-flex">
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
                  'h-8 rounded-xl px-2.5 text-xs font-semibold transition',
                  locale === nextLocale
                    ? 'bg-primary text-primary-foreground shadow-[0_0_0_1px_var(--color-primary)]'
                    : 'text-foreground hover:bg-card',
                ].join(' ')}
              >
                {localeLabel[nextLocale]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  )
}
