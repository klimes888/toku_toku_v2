import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { cookies } from 'next/headers'
import { getLocale } from 'next-intl/server'
import './globals.css'

import { locales, type AppLocale } from '@/i18n/locales'
import { Providers } from './providers'

export const metadata: Metadata = {
  title: 'Toku Toku',
  description: 'Multi-tenant storefront intelligence platform',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode
}>) {
  const cookieStore = await cookies()
  const cookieLocale = cookieStore.get('toku-toku-locale')?.value
  const resolvedLocale = cookieLocale ?? (await getLocale())
  const locale: AppLocale = (locales as readonly string[]).includes(
    resolvedLocale,
  )
    ? (resolvedLocale as AppLocale)
    : 'ko'

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <Providers initialLocale={locale}>{children}</Providers>
      </body>
    </html>
  )
}
