import type { Store } from '@/types/api'
import type { StoreCard } from '@/components/organisms/discovery-card-list'
import type { AppLocale } from '@/i18n/locales'
import { getFeatureTagLabel } from '@/lib/features/feature-tags-lang'
import koMessages from '@/messages/ko.json'
import jaMessages from '@/messages/ja.json'
import enMessages from '@/messages/en.json'

type LocalizedText =
  | {
      en?: string
      ja?: string
      ko?: string
    }
  | string
  | null
  | undefined

type StoreOpenState =
  | 'open'
  | 'closing_soon'
  | 'opening_soon'
  | 'break_time'
  | 'closed'
  | 'day_off'

const messagesByLocale = {
  ko: koMessages,
  ja: jaMessages,
  en: enMessages,
} as const

function getNestedValue(obj: unknown, path: string): string | undefined {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in acc) {
      return (acc as Record<string, unknown>)[key]
    }
    return undefined
  }, obj) as string | undefined
}

function msg(
  locale: AppLocale,
  path: string,
  vars: Record<string, string | number> = {},
): string {
  const template = getNestedValue(messagesByLocale[locale], path) ?? path
  return Object.entries(vars).reduce((acc, [key, value]) => {
    return acc.replaceAll(`{${key}}`, String(value))
  }, template)
}

function getOpenStateLabel(locale: AppLocale, state: StoreOpenState): string {
  return msg(locale, `store.mapper.openState.${state}`)
}

const SOON_THRESHOLD_MINUTES = 30

type CrowdInfo = StoreCard['crowd']
type PopularityInfo = NonNullable<StoreCard['popularity']>

function getCrowdLabel(locale: AppLocale, level: CrowdInfo['level']): string {
  return msg(locale, `store.mapper.crowd.${String(level)}`)
}

function getDayOfWeekIndex(dayOfWeek: string | number | undefined): number {
  if (typeof dayOfWeek === 'number') return dayOfWeek
  if (typeof dayOfWeek === 'string' && /^\d+$/.test(dayOfWeek)) {
    const n = Number.parseInt(dayOfWeek, 10)
    return Number.isFinite(n) ? n : -1
  }
  switch (dayOfWeek) {
    case 'sunday':
      return 0
    case 'monday':
      return 1
    case 'tuesday':
      return 2
    case 'wednesday':
      return 3
    case 'thursday':
      return 4
    case 'friday':
      return 5
    case 'saturday':
      return 6
    default:
      return -1
  }
}

function getMinutesFromTimeText(value: string): number | null {
  const parts = value.split(':')
  if (parts.length < 2) return null

  const hours = Number(parts[0])
  const minutes = Number(parts[1])
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    Number.isNaN(hours) ||
    Number.isNaN(minutes)
  ) {
    return null
  }

  return hours * 60 + minutes
}

function getMinutesFromDate(value: Date): number {
  return value.getHours() * 60 + value.getMinutes()
}

function getCrowdLevelByPercent(percent: number): CrowdInfo['level'] {
  if (percent >= 80) return 5
  if (percent >= 60) return 4
  if (percent >= 40) return 3
  if (percent >= 20) return 2
  return 1
}

export function getCrowdInfo(
  popularTimes: RelationalList<any>,
  locale: AppLocale,
): CrowdInfo {
  const items = getRelationDocs(popularTimes)
  if (!items.length) {
    return { label: getCrowdLabel(locale, 0), level: 0 }
  }

  const now = new Date()
  const today = now.getDay()
  const currentHour = now.getHours()

  const currentPopularTime = items.find(
    (popularTime) =>
      typeof popularTime === 'object' &&
      getDayOfWeekIndex(popularTime?.day_of_week) === today &&
      Number(popularTime?.hour) === currentHour,
  )

  const percent = Number(currentPopularTime?.occupancy_percent)

  if (!Number.isFinite(percent)) {
    return { label: getCrowdLabel(locale, 0), level: 0 }
  }

  const level = getCrowdLevelByPercent(percent)

  return {
    label: getCrowdLabel(locale, level),
    level,
  }
}

function getOpeningRangeMinutes(
  hour: any,
): { open: number; close: number } | null {
  if (!hour || typeof hour !== 'object' || hour.closed) return null

  const openText = getTimeText(hour.open_time)
  const closeText = getTimeText(hour.close_time)

  const open = getMinutesFromTimeText(openText)
  const close = getMinutesFromTimeText(closeText)

  if (open == null || close == null) return null

  return {
    open,
    close: close <= open ? close + 24 * 60 : close,
  }
}

function getTodayOpeningRanges(
  store_opening_hours?: RelationalList<any>,
  now: Date = new Date(),
): Array<{ open: number; close: number }> {
  const hours = getRelationDocs(store_opening_hours)
  if (!hours.length) return []

  const today = now.getDay()

  return hours
    .filter(
      (hour) =>
        typeof hour === 'object' &&
        getDayOfWeekIndex(hour?.day_of_week) === today,
    )
    .map(getOpeningRangeMinutes)
    .filter((range): range is { open: number; close: number } => Boolean(range))
    .sort((a, b) => a.open - b.open)
}

function hasTodayClosedRecord(
  store_opening_hours?: RelationalList<any>,
  now: Date = new Date(),
): boolean {
  const hours = getRelationDocs(store_opening_hours)
  if (!hours.length) return false

  const today = now.getDay()

  return hours.some(
    (hour) =>
      typeof hour === 'object' &&
      getDayOfWeekIndex(hour?.day_of_week) === today &&
      Boolean(hour.closed),
  )
}

function getOpenState(
  store_opening_hours?: RelationalList<any>,
): StoreOpenState {
  const now = new Date()
  const ranges = getTodayOpeningRanges(store_opening_hours, now)
  if (ranges.length === 0) {
    return hasTodayClosedRecord(store_opening_hours, now) ? 'day_off' : 'closed'
  }

  const currentMinutes = getMinutesFromDate(now)

  for (const range of ranges) {
    const normalizedCurrent =
      range.open >= 24 * 60 && currentMinutes < range.close % (24 * 60)
        ? currentMinutes + 24 * 60
        : currentMinutes

    if (normalizedCurrent >= range.open && normalizedCurrent < range.close) {
      const minutesUntilClose = range.close - normalizedCurrent
      return minutesUntilClose <= SOON_THRESHOLD_MINUTES
        ? 'closing_soon'
        : 'open'
    }
  }

  const nextRange = ranges.find((range) => currentMinutes < range.open)
  if (nextRange) {
    const minutesUntilOpen = nextRange.open - currentMinutes
    if (minutesUntilOpen <= SOON_THRESHOLD_MINUTES) return 'opening_soon'

    const previousRange = [...ranges]
      .reverse()
      .find((range) => currentMinutes >= range.close)

    if (previousRange) return 'break_time'
    return 'closed'
  }

  return 'closed'
}

function getText(value: unknown, locale: AppLocale = 'ko'): string {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'object') {
    const record = value as Record<string, string | undefined>
    return record[locale] || record.ko || record.ja || record.en || ''
  }
  return ''
}

type RelationalList<T> =
  | Array<number | T>
  | {
      docs?: Array<number | T>
      hasNextPage?: boolean
      totalDocs?: number
    }
  | null
  | undefined

function getRelationDocs<T>(value: RelationalList<T>): Array<number | T> {
  if (!value) return []
  if (Array.isArray(value)) return value
  if (typeof value === 'object' && Array.isArray(value.docs)) return value.docs
  return []
}

function getMatchVectorScore(value: unknown): number | null {
  const score = Number(value)
  if (!Number.isFinite(score) || score <= 0) return null
  return Math.max(0, Math.min(1, score))
}

function getMatchVectorEntries(
  featureStores: RelationalList<any>,
  locale: AppLocale,
): MatchVectorEntry[] {
  const stores = getRelationDocs(featureStores)
  if (!stores.length) return []

  const scoreByKey = new Map<string, number>()

  for (const featureStore of stores) {
    if (!featureStore || typeof featureStore !== 'object') continue

    const vector = (featureStore as any).match_vector
    if (!vector || typeof vector !== 'object' || Array.isArray(vector)) continue

    for (const [rawKey, rawValue] of Object.entries(
      vector as Record<string, unknown>,
    )) {
      const key = rawKey.trim().toLowerCase()
      if (!key) continue

      const score = getMatchVectorScore(rawValue)
      if (score == null) continue

      const current = scoreByKey.get(key)
      if (current == null || score > current) {
        scoreByKey.set(key, score)
      }
    }
  }

  return Array.from(scoreByKey.entries())
    .map(([key, score]) => ({
      key,
      label: getFeatureTagLabel(key, locale),
      score,
    }))
    .sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score
      return left.label.localeCompare(right.label)
    })
}

function getTimeText(value: unknown): string {
  if (!value) return ''

  if (typeof value === 'string') {
    if (/^\d{2}:\d{2}$/.test(value)) return value

    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) {
      return `${String(date.getUTCHours()).padStart(2, '0')}:${String(
        date.getUTCMinutes(),
      ).padStart(2, '0')}`
    }

    return ''
  }

  if (typeof value === 'object') {
    return (
      getText(value as LocalizedText, 'ko') ||
      getText(value as LocalizedText, 'ja')
    )
  }

  return ''
}

function getImageUrl(thumbnail?: (number | any)[] | null): string {
  if (!thumbnail || !Array.isArray(thumbnail) || thumbnail.length === 0) {
    return ''
  }

  const preferred =
    thumbnail.find(
      (image) => typeof image === 'object' && image?.is_tumbnail,
    ) || thumbnail.find((image) => typeof image === 'object' && image?.url)

  if (typeof preferred === 'object' && preferred?.url) return preferred.url
  return ''
}

type CategoryScope = 'store' | 'menu' | string

type CardCategory = {
  id: string
  title: string
}

type MatchVectorEntry = {
  key: string
  label: string
  score: number
}

function getCategoryScope(category: any): string {
  const fullPath =
    typeof category?.full_path === 'string' ? category.full_path : ''
  return fullPath.split('/')[0] || ''
}

function getStoreCategories(
  categories?: (number | any)[] | null,
  locale: AppLocale = 'ko',
  scope: CategoryScope = 'store',
): CardCategory[] {
  if (!categories || !Array.isArray(categories)) return []

  return categories
    .filter((category) => {
      if (!category || typeof category !== 'object') return false
      return getCategoryScope(category) === scope
    })
    .map((category) => {
      return {
        id: String(category.id),
        title: getText(category.title, locale),
      }
    })
    .filter((category) => category.id && category.title)
}

function getGenres(
  genres?: (number | any)[] | null,
  locale: AppLocale = 'ko',
): string[] {
  if (!genres || !Array.isArray(genres)) return []

  return genres
    .map((genre) => {
      const title = typeof genre === 'object' ? genre?.title : null
      return getText(title, locale)
    })
    .filter(Boolean)
}

function getCategories(
  categories?: (number | any)[] | null,
  locale: AppLocale = 'ko',
  scope: CategoryScope = 'store',
): string[] {
  return getStoreCategories(categories, locale, scope)
    .slice(0, 3)
    .map((a) => a.title)
}

function getRegionAndArea(address?: any | null): {
  region: string
  area: string
} {
  if (!address || typeof address !== 'object') {
    return { region: '', area: '' }
  }

  const addr =
    address.ko?.address_region || address.ko?.address_locality
      ? address.ko
      : address.ja?.address_region || address.ja?.address_locality
        ? address.ja
        : address.en?.address_region || address.en?.address_locality
          ? address.en
          : address

  const region = addr?.address_region || ''
  const area = addr?.address_locality || ''

  return { region, area }
}

function getTodayHours(store_opening_hours?: RelationalList<any>): string {
  const hours = getRelationDocs(store_opening_hours)
  if (!hours.length) {
    return '-'
  }

  const today = new Date()
  const dayOfWeek = today.getDay()

  for (const hour of hours) {
    if (
      typeof hour === 'object' &&
      getDayOfWeekIndex(hour?.day_of_week) === dayOfWeek
    ) {
      if (hour.closed) return '휴무'
      const open = getTimeText(hour.open_time)
      const close = getTimeText(hour.close_time)
      if (open && close) return `${open} ~ ${close}`
    }
  }

  return '-'
}

function getLastOrder(
  store_opening_hours?: RelationalList<any>,
): string | null {
  const hours = getRelationDocs(store_opening_hours)
  if (!hours.length) return null

  const today = new Date()
  const dayOfWeek = today.getDay()

  for (const hour of hours) {
    if (
      typeof hour === 'object' &&
      getDayOfWeekIndex(hour?.day_of_week) === dayOfWeek
    ) {
      const lastOrder = getTimeText(hour.last_order)
      return lastOrder || null
    }
  }

  return null
}

function getPriceCategory(
  store_price_range: RelationalList<any>,
  locale: AppLocale,
): string {
  const ranges = getRelationDocs(store_price_range)
  if (!ranges.length) {
    return msg(locale, 'store.mapper.price.unknown')
  }

  const sortedRanges = ranges
    .filter((range) => typeof range === 'object')
    .sort((a, b) => {
      const voteDiff = Number(b?.vote ?? 0) - Number(a?.vote ?? 0)
      if (voteDiff !== 0) return voteDiff
      return (
        Number(a?.order ?? a?.price_level ?? 0) -
        Number(b?.order ?? b?.price_level ?? 0)
      )
    })

  const priceInfo = sortedRanges[0]
  if (!priceInfo) return msg(locale, 'store.mapper.price.unknown')

  const min = Number(priceInfo.min_price ?? 0)
  const max = priceInfo.max_price == null ? null : Number(priceInfo.max_price)

  if (min === 0 && (!max || max === 0))
    return msg(locale, 'store.mapper.price.unknown')
  if (max == null || max === 0)
    return msg(locale, 'store.mapper.price.minOrMore', {
      min: min.toLocaleString(),
    })

  return msg(locale, 'store.mapper.price.range', {
    min: min.toLocaleString(),
    max: max.toLocaleString(),
  })
}

function getStoreRating(store: Store): number {
  const directRating = Number((store as any).rating ?? 0)
  if (directRating > 0) return directRating

  const ratings = getRelationDocs((store as any).ratings)
  const totalRating = ratings.find((rating: any) => {
    return rating?.type === 'total' || rating?.section === 'average'
  }) as any

  return Number(totalRating?.ratings ?? 0)
}

function getCardTags(store: Store, locale: AppLocale): string[] {
  const tags = new Set<string>()

  const storeTags = getRelationDocs((store as any).tags)
  for (const tag of storeTags) {
    if (!tag || typeof tag !== 'object') continue
    const title = getText((tag as any).title, locale)
    const presentTitle =
      typeof (tag as any).present_title === 'string'
        ? (tag as any).present_title
        : ''
    const value = (title || presentTitle).trim()
    if (value) tags.add(value)
  }

  const openState = getOpenState(store.store_opening_hours)
  if (openState === 'open') tags.add(getOpenStateLabel(locale, openState))

  const ratingSummaries = (store as any).rating_summaries
  if (Array.isArray(ratingSummaries)) {
    const tabelog = ratingSummaries.find(
      (summary: any) => summary?.service_type === 'tabelog',
    )

    const google = ratingSummaries.find(
      (summary: any) => summary?.service_type === 'google',
    )
    if (tabelog?.rating >= 3.4)
      tags.add(
        msg(locale, 'store.mapper.tags.tabelogRating', {
          rating: Number(tabelog.rating).toFixed(2),
        }),
      )

    if (google?.rating < 4.2)
      tags.add(
        msg(locale, 'store.mapper.tags.googleRating', {
          rating: Number(google.rating).toFixed(2),
        }),
      )
    // if (tabelog?.review_count) tags.add(`리뷰 ${tabelog.review_count}개`)
  }
  const payments = store.payments
  if (
    Array.isArray(payments) &&
    payments.some(
      (p) => typeof p === 'object' && p !== null && (p as any).type === 'card',
    )
  ) {
    tags.add(msg(locale, 'store.mapper.tags.cardAccepted'))
  }

  return Array.from(tags)
}

function getSpecialMenuNames(store: Store): string[] {
  const menus = getRelationDocs((store as any).menus)
  if (!menus.length) return []

  return menus
    .filter(
      (menu: any) => menu?.is_signature || menu?.is_popular || menu?.order < 3,
    )
    .map((menu: any) => menu?.present_title || getText(menu?.title, 'ja'))
    .filter(Boolean)
    .slice(0, 3)
}

function getReason(store: Store, locale: AppLocale): Record<string, string> {
  const summary = getText((store as any)?.summary, locale)
  const descript = getText(store?.descript, locale)
  const subDescript = getText(store?.sub_descript, locale)

  return { summary, descript, subDescript }
}

function getPopularity(store: Store): PopularityInfo | null {
  const popularity = (store as any)?.popularity
  if (!popularity || typeof popularity !== 'object') return null

  const rank = Number((popularity as any).rank)
  const score = Number((popularity as any).score)
  const trendRatio = Number((popularity as any).trend_ratio)
  const trendConsecutiveGrowthDays = Number(
    (popularity as any).trend_consecutive_growth_days,
  )
  const trendDirection =
    typeof (popularity as any).trend_direction === 'string'
      ? (popularity as any).trend_direction
      : null
  const calculatedAt =
    typeof (popularity as any).calculated_at === 'string'
      ? (popularity as any).calculated_at
      : null

  const safeRank = Number.isFinite(rank) ? rank : null
  const safeScore = Number.isFinite(score) ? score : null
  const safeTrendRatio = Number.isFinite(trendRatio) ? trendRatio : null
  const safeGrowthDays = Number.isFinite(trendConsecutiveGrowthDays)
    ? trendConsecutiveGrowthDays
    : null

  if (
    safeRank == null &&
    safeScore == null &&
    safeTrendRatio == null &&
    trendDirection == null
  ) {
    return null
  }

  return {
    calculatedAt,
    isTrending:
      trendDirection === 'up' &&
      safeTrendRatio != null &&
      safeTrendRatio >= 1.15,
    rank: safeRank,
    score: safeScore,
    trendConsecutiveGrowthDays: safeGrowthDays,
    trendDirection,
    trendRatio: safeTrendRatio,
  }
}

function getRegionAndAreaByLocale(
  address: any | null | undefined,
  locale: AppLocale,
): { region: string; area: string } {
  if (!address || typeof address !== 'object') return { region: '', area: '' }

  const byLocale = (address as any)?.[locale]
  const fallback =
    (address as any)?.ko ?? (address as any)?.ja ?? (address as any)?.en ?? null
  const addr = byLocale ?? fallback ?? address

  return {
    region: String(addr?.address_region || ''),
    area: String(addr?.address_locality || ''),
  }
}

export function mapStoreToCard(
  store: Store,
  opts: { seed?: string; locale?: AppLocale } = {},
): StoreCard {
  const locale = opts.locale ?? 'ko'

  const { region, area } = getRegionAndAreaByLocale(store.address, locale)

  const imageUrl = getImageUrl(store.thumbnail)
  const openingHours = getRelationDocs(store.store_opening_hours)
  const hasOpeningHours = openingHours.length > 0
  const openState = getOpenState(store.store_opening_hours)
  const matchVector = getMatchVectorEntries(store.feature_stores, locale)
  const storeCategories = getCategories(store.categories, locale, 'store')
  const drinkCategories = getGenres(store.genres, locale)
  const popularity = getPopularity(store)

  const simplifiedOpenState: StoreCard['openState'] =
    openState === 'open' ? 'open' : 'closed'
  const openLabel =
    hasOpeningHours && openState !== 'open'
      ? getOpenStateLabel(locale, openState)
      : ''

  return {
    id: String(store.id),
    imageUrl: imageUrl || undefined,
    matchScore:
      typeof (store as any).match_score === 'number'
        ? (store as any).match_score
        : null,
    popularity,
    name: {
      ko:
        getText(store.name, 'ko') ||
        getText(store.name, 'ja') ||
        store.present_title,
      ja: getText(store.name, 'ja') || store.present_title,
      en:
        getText(store.name, 'en') ||
        getText(store.name, 'ja') ||
        store.present_title,
    },
    region,
    area: area ? area : '-',
    storeCategory: storeCategories[0] ?? '전체',
    drinkCategory: drinkCategories[0] ?? '전체',
    imageSeed:
      opts.seed ||
      // getFirstNonEmptyText(locale, store.name) ||
      store.present_title ||
      'Store',
    openState: simplifiedOpenState,
    openLabel,
    hasOpeningHours,
    todayHours: getTodayHours(store.store_opening_hours),
    lastOrder: getLastOrder(store.store_opening_hours),
    genres: drinkCategories,
    categories: storeCategories,
    crowd: getCrowdInfo(store['popular-times'], locale),
    priceCategory: getPriceCategory(store.store_price_range, locale),
    priceAvg:
      typeof (store as any).price_avg === 'string'
        ? (store as any).price_avg
        : '-',
    rating: getStoreRating(store),
    solo: 3,
    talk: 3,
    local: 3,
    tags: getCardTags(store, locale),
    special: getSpecialMenuNames(store),
    matchVector,
    reason: getReason(store, locale),
    coordinates: { lat: store.lat, lng: store.lng },
  }
}

export function mapStoresToCards(
  stores: Store[],
  opts: { locale?: AppLocale } = {},
): StoreCard[] {
  return stores.map((store) => mapStoreToCard(store, opts))
}
