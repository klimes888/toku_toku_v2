import type { Store } from '@/types/api'
import type { StoreCard } from '@/components/organisms/discovery-card-list'
import type { AppLocale } from '@/i18n/locales'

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

const OPEN_STATE_LABELS: Record<StoreOpenState, string> = {
  open: '영업중',
  closing_soon: '잠시 후 영업종료',
  opening_soon: '잠시 후 영업',
  break_time: '브레이크타임',
  closed: '영업종료',
  day_off: '휴무',
}

const SOON_THRESHOLD_MINUTES = 30

type CrowdInfo = StoreCard['crowd']

const CROWD_LABELS_BY_LEVEL: Record<CrowdInfo['level'], string> = {
  0: '정보 없음',
  1: '한산',
  2: '여유',
  3: '보통',
  4: '붐빔',
  5: '매우 붐빔',
}

function getDayOfWeekIndex(dayOfWeek: string | number | undefined): number {
  if (typeof dayOfWeek === 'number') return dayOfWeek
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
  const [hours, minutes] = value.split(':').map(Number)
  if (
    !hours ||
    !minutes ||
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes)
  )
    return null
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

function getCrowdInfo(popularTimes?: (number | any)[] | null): CrowdInfo {
  if (!popularTimes || !Array.isArray(popularTimes)) {
    return { label: '정보 없음', level: 0 }
  }

  const now = new Date()
  const today = now.getDay()
  const currentHour = now.getHours()

  const currentPopularTime = popularTimes.find(
    (popularTime) =>
      typeof popularTime === 'object' &&
      getDayOfWeekIndex(popularTime?.day_of_week) === today &&
      Number(popularTime?.hour) === currentHour,
  )

  const percent = Number(currentPopularTime?.occupancy_percent)

  if (!Number.isFinite(percent)) {
    return { label: '정보 없음', level: 0 }
  }

  const level = getCrowdLevelByPercent(percent)
  return {
    label: CROWD_LABELS_BY_LEVEL[level],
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
  store_opening_hours?: (number | any)[] | null,
  now: Date = new Date(),
): Array<{ open: number; close: number }> {
  if (!store_opening_hours || !Array.isArray(store_opening_hours)) return []

  const today = now.getDay()

  return store_opening_hours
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
  store_opening_hours?: (number | any)[] | null,
  now: Date = new Date(),
): boolean {
  if (!store_opening_hours || !Array.isArray(store_opening_hours)) return false

  const today = now.getDay()

  return store_opening_hours.some(
    (hour) =>
      typeof hour === 'object' &&
      getDayOfWeekIndex(hour?.day_of_week) === today &&
      Boolean(hour.closed),
  )
}

function getOpenState(
  store_opening_hours?: (number | any)[] | null,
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

function getText(value: LocalizedText, locale: AppLocale = 'ko'): string {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'object') {
    const record = value as Record<string, string | undefined>
    return record[locale] || record.ko || record.ja || record.en || ''
  }
  return ''
}

function getFirstNonEmptyText(
  locale: AppLocale,
  ...values: LocalizedText[]
): string {
  for (const value of values) {
    const text = getText(value, locale)
    if (text) return text
  }
  return ''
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

function getCategories(
  categories?: (number | any)[] | null,
  genres?: (number | any)[] | null,
  locale: AppLocale = 'ko',
): string[] {
  const result: string[] = []

  if (genres && Array.isArray(genres)) {
    for (const g of genres) {
      const title = typeof g === 'object' ? g?.title : null
      if (title) result.push(getText(title, locale))
    }
  }

  if (categories && Array.isArray(categories)) {
    for (const c of categories) {
      const name = typeof c === 'object' ? c?.name : null
      if (name) result.push(getText(name, locale))
    }
  }

  return result.slice(0, 3)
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

function getTodayHours(store_opening_hours?: (number | any)[] | null): string {
  if (!store_opening_hours || !Array.isArray(store_opening_hours)) {
    return '정보 없음'
  }

  const today = new Date()
  const dayOfWeek = today.getDay()

  for (const hour of store_opening_hours) {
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

  return '정보 없음'
}

function getLastOrder(
  store_opening_hours?: (number | any)[] | null,
): string | null {
  if (!store_opening_hours || !Array.isArray(store_opening_hours)) return null

  const today = new Date()
  const dayOfWeek = today.getDay()

  for (const hour of store_opening_hours) {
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

function getPriceCategory(store_price_range?: (number | any)[] | null): string {
  if (!store_price_range || !Array.isArray(store_price_range)) {
    return '정보 없음'
  }

  const ranges = store_price_range
    .filter((range) => typeof range === 'object')
    .sort((a, b) => {
      const voteDiff = Number(b?.vote ?? 0) - Number(a?.vote ?? 0)
      if (voteDiff !== 0) return voteDiff
      return (
        Number(a?.order ?? a?.price_level ?? 0) -
        Number(b?.order ?? b?.price_level ?? 0)
      )
    })

  const priceInfo = ranges[0]
  if (!priceInfo) return '정보 없음'

  const min = Number(priceInfo.min_price ?? 0)
  const max = priceInfo.max_price == null ? null : Number(priceInfo.max_price)

  if (min === 0 && (!max || max === 0)) return '정보 없음'
  if (max == null || max === 0) return `${min.toLocaleString()}엔 이상`

  return `${min.toLocaleString()}엔 ~ ${max.toLocaleString()}엔`
}

function getStoreRating(store: Store): number {
  const directRating = Number((store as any).rating ?? 0)
  if (directRating > 0) return directRating

  const totalRating = Array.isArray((store as any).ratings)
    ? (store as any).ratings.find(
        (rating: any) =>
          rating?.type === 'total' || rating?.section === 'average',
      )
    : null

  return Number(totalRating?.ratings ?? 0)
}

function getCardTags(store: Store): string[] {
  const tags = new Set<string>()

  const ratingSummaries = (store as any).rating_summaries
  if (Array.isArray(ratingSummaries)) {
    const tabelog = ratingSummaries.find(
      (summary: any) => summary?.service_type === 'tabelog',
    )

    const google = ratingSummaries.find(
      (summary: any) => summary?.service_type === 'google',
    )
    if (tabelog?.rating >= 3.4)
      tags.add(`타베로그 ${Number(tabelog.rating).toFixed(2)}`)

    if (google?.rating < 4.2)
      tags.add(`구글 ${Number(tabelog.rating).toFixed(2)}`)
    // if (tabelog?.review_count) tags.add(`리뷰 ${tabelog.review_count}개`)
  }
  const payments = store.payments
  if (
    Array.isArray(payments) &&
    payments.some(
      (p) => typeof p === 'object' && p !== null && (p as any).type === 'card',
    )
  ) {
    tags.add('카드 가능')
  }
  console.log('store.store_opening_hours', store.store_opening_hours)
  const openState = getOpenState(store.store_opening_hours)
  tags.add(OPEN_STATE_LABELS[openState])

  return Array.from(tags).slice(0, 4)
}

function getSpecialMenuNames(store: Store): string[] {
  const menus = (store as any).menus
  if (!Array.isArray(menus)) return []

  return menus
    .filter(
      (menu: any) => menu?.is_signature || menu?.is_popular || menu?.order < 3,
    )
    .map((menu: any) => menu?.present_title || getText(menu?.title, 'ja'))
    .filter(Boolean)
    .slice(0, 3)
}

function getReason(store: Store, locale: AppLocale): string {
  const summary = getFirstNonEmptyText(
    locale,
    (store as any).summary,
    (store as any).descript,
    (store as any).sub_descript,
  )

  if (!summary) return ''
  return summary.length > 90 ? `${summary.slice(0, 90)}...` : summary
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
    region: addr?.address_region || '',
    area: addr?.address_locality || '',
  }
}

export function mapStoreToCard(
  store: Store,
  opts: { seed?: string; locale?: AppLocale } = {},
): StoreCard {
  const locale = opts.locale ?? 'ko'
  const { region, area } = getRegionAndAreaByLocale(store.address, locale)
  const imageUrl = getImageUrl(store.thumbnail)
  const openState = getOpenState(store.store_opening_hours)
  const simplifiedOpenState: StoreCard['openState'] =
    openState === 'open' ? 'open' : 'closed'
  return {
    id: String(store.id),
    imageUrl: imageUrl || undefined,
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
    area,
    imageSeed:
      opts.seed ||
      getFirstNonEmptyText(locale, store.name) ||
      store.present_title ||
      'Store',
    openState: simplifiedOpenState,
    openLabel: OPEN_STATE_LABELS[openState],
    todayHours: getTodayHours(store.store_opening_hours),
    lastOrder: getLastOrder(store.store_opening_hours),
    categories: getCategories(store.categories, store.genres, locale),
    crowd: getCrowdInfo(store['popular-times']),
    priceCategory: getPriceCategory(store.store_price_range),
    storeCategory: store.slug?.split('-')[0] || 'unknown',
    drinkCategory: '상관없음',
    rating: getStoreRating(store),
    solo: 3,
    talk: 3,
    local: 3,
    tags: getCardTags(store),
    special: getSpecialMenuNames(store),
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
