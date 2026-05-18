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
  // Keep a cookie so Middleware/SSR can pick up the same locale as the client.
  document.cookie = `${STORAGE_KEY}=${encodeURIComponent(locale)}; Path=/; Max-Age=31536000; SameSite=Lax`
}

export function I18nProvider({
  children,
  initialLocale,
}: {
  children: ReactNode
  initialLocale?: Locale
}) {
  const [locale, setLocaleState] = useState<Locale>(
    initialLocale ?? defaultLocale,
  )

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)

    const next =
      saved && isLocale(saved)
        ? saved
        : (() => {
            const browserLocale = navigator.language.toLowerCase()
            if (browserLocale.startsWith('ja')) return 'ja'
            if (browserLocale.startsWith('en')) return 'en'
            return defaultLocale
          })()

    localStorage.setItem(STORAGE_KEY, next)
    setLocaleCookie(next)
    setLocaleState(next)
  }, [])

  const setLocale = (nextLocale: Locale) => {
    localStorage.setItem(STORAGE_KEY, nextLocale)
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
