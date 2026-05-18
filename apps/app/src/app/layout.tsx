import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

import { defaultLocale } from '@/i18n/locales'
import { Providers } from './providers'

export const metadata: Metadata = {
  title: 'Toku Toku',
  description: 'Multi-tenant storefront intelligence platform',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode
}>) {
  // const locale = params.locale as AppLocale
  // if (!locales.includes(locale)) notFound()

  return (
    <html lang={defaultLocale} suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
