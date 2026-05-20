declare module 'next-intl' {
  // Fallback declarations to avoid TS2307 from editor/TS server export-map issues.
  // Prefer the real package types when they resolve correctly.
  export const NextIntlClientProvider: any
  export function useTranslations(namespace?: string): (key: string, values?: Record<string, any>) => string
}
