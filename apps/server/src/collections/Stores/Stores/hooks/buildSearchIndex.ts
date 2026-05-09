import { CollectionBeforeChangeHook } from 'payload'

const LOCALES = ['en', 'ja', 'ko'] as const
type Locale = (typeof LOCALES)[number]

const normalizeText = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFKC')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\b(?:https?|ftp):\/\/\S+\b/gi, ' ')
    .replace(/\bwww\.\S+\b/gi, ' ')
    .replace(/\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi, ' ')
    .replace(/\b(?:l\.?o\.?|lo)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const tokenize = (value: string): string[] => {
  const normalized = normalizeText(value)
  if (!normalized) return []
  return [...new Set(normalized.split(' ').filter(Boolean))]
}

const extractTextValues = (value: unknown): string[] => {
  if (value == null) return []

  if (typeof value === 'string' || typeof value === 'number') {
    return [String(value)]
  }

  if (Array.isArray(value)) {
    return value.flatMap((item) => extractTextValues(item))
  }

  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).flatMap((item) =>
      extractTextValues(item),
    )
  }

  return []
}

const extractAddressText = (value: unknown): string =>
  extractTextValues(value).join(' ')

const sanitizeParts = (parts: Array<unknown>): string[] =>
  parts
    .flatMap((part) => extractTextValues(part))
    .map((part) => normalizeText(part))
    .filter(Boolean)

export const buildSearchIndexHook: CollectionBeforeChangeHook = async ({
  data,
}) => {
  const nextSearchText: Record<Locale, string> = {
    en: '',
    ja: '',
    ko: '',
  }

  const nextSearchToken: Record<Locale, string[]> = {
    en: [],
    ja: [],
    ko: [],
  }

  for (const locale of LOCALES) {
    const parts = sanitizeParts([
      data?.name?.[locale],
      data?.descript?.[locale],
      data?.sub_descript?.[locale],
      data?.summary?.[locale],
      extractAddressText(data?.address?.[locale]),
    ])

    nextSearchText[locale] = parts.join(' ')
    nextSearchToken[locale] = [
      ...new Set(parts.flatMap((part) => tokenize(part))),
    ]
  }

  data.search_text = nextSearchText
  data.search_token = nextSearchToken

  return data
}
