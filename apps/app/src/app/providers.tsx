'use client'

import * as React from 'react'
import { ThemeProvider } from 'next-themes'

import type { AppLocale } from '@/i18n/locales'
import { I18nProvider } from '@/i18n/i18nProvider'
import { AuthProvider } from '@/context/AuthContext'
import { Toaster } from '@/components/ui/sonner'

export type ProvidersProps = Readonly<{
  initialLocale?: AppLocale
  children: React.ReactNode
}>

export function Providers({ initialLocale, children }: ProvidersProps) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
    >
      <I18nProvider initialLocale={initialLocale}>
        <AuthProvider>{children}</AuthProvider>
        <Toaster />
      </I18nProvider>
    </ThemeProvider>
  )
}
