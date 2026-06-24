'use client'

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { NextIntlClientProvider } from 'next-intl'

import { defaultLocale, locales, type AppLocale } from './locales'
import ko from '../messages/ko.json'
import ja from '../messages/ja.json'
import en from '../messages/en.json'

type Locale = AppLocale

const STORAGE_KEY = 'toku-toku-locale'

const messagesByLocale = { ko, ja, en } as const

type I18nContextValue = {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: (path: string) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

function getNestedValue(obj: unknown, path: string): string {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in acc) {
      return (acc as Record<string, unknown>)[key]
    }

    return undefined
  }, obj) as string
}

function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value)
}

function setLocaleCookie(locale: Locale) {
  document.cookie = `toku-toku-locale=${encodeURIComponent(
    locale,
  )}; Path=/; Max-Age=31536000; SameSite=Lax`
}

function getHtmlLocale(): Locale | null {
  if (typeof document === 'undefined') return null

  const value = document.documentElement.lang.trim()
  return isLocale(value) ? value : null
}

function getInitialLocale(initialLocale?: Locale): Locale {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && isLocale(saved)) return saved
  }

  if (initialLocale) return initialLocale

  const htmlLocale = getHtmlLocale()
  return htmlLocale ?? defaultLocale
}

export function I18nProvider({
  children,
  initialLocale,
}: {
  children: ReactNode
  initialLocale?: Locale
}) {
  const [locale, setLocaleState] = useState<Locale>(() =>
    getInitialLocale(initialLocale),
  )

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    const next = saved && isLocale(saved) ? saved : locale

    localStorage.setItem(STORAGE_KEY, next)
    document.documentElement.lang = next
    setLocaleCookie(next)

    if (next !== locale) {
      setLocaleState(next)
    }
  }, [locale])

  const setLocale = (nextLocale: Locale) => {
    localStorage.setItem(STORAGE_KEY, nextLocale)
    document.documentElement.lang = nextLocale
    setLocaleCookie(nextLocale)
    setLocaleState(nextLocale)
  }

  const value = useMemo<I18nContextValue>(() => {
    return {
      locale,
      setLocale,
      t: (path: string) =>
        getNestedValue(messagesByLocale[locale], path) ?? path,
    }
  }, [locale])

  return (
    <I18nContext.Provider value={value}>
      <NextIntlClientProvider
        locale={locale}
        messages={messagesByLocale[locale]}
      >
        {children}
      </NextIntlClientProvider>
    </I18nContext.Provider>
  )
}

export function useI18n() {
  const ctx = useContext(I18nContext)

  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider')
  }

  return ctx
}
