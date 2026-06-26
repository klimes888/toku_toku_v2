import { getRequestConfig } from 'next-intl/server'

import { defaultLocale, locales, type AppLocale } from './locales'

function isLocale(value: string): value is AppLocale {
  return (locales as readonly string[]).includes(value)
}

export default getRequestConfig(async ({ requestLocale }) => {
  const resolved = await requestLocale
  const locale = resolved && isLocale(resolved) ? resolved : defaultLocale

  const messages = (await import(`../messages/${locale}.json`)).default

  return {
    locale,
    messages,
    timeZone: 'Asia/Tokyo',
  }
})
