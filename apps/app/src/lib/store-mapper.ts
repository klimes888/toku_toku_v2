import type { Store } from '@/types/api'
import type { StoreCard } from '@/components/organisms/discovery-card-list'

type LocalizedText = {
  en?: string
  ja?: string
  ko?: string
} | string | null | undefined

function getText(value: LocalizedText, locale: string = 'ko'): string {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'object') {
    return (value as Record<string, string>)[locale] || ''
  }
  return ''
}

function getImageUrl(thumbnail?: (number | any)[] | null): string {
  if (!thumbnail || !Array.isArray(thumbnail) || thumbnail.length === 0)
    return ''
  const first = thumbnail[0]
  if (typeof first === 'object' && first?.url) return first.url
  return ''
}

function getCategories(
  categories?: (number | any)[] | null,
  genres?: (number | any)[] | null,
): string[] {
  const result: string[] = []

  if (genres && Array.isArray(genres)) {
    for (const g of genres) {
      const title = typeof g === 'object' ? g?.title : null
      if (title) result.push(getText(title, 'ko'))
    }
  }

  if (categories && Array.isArray(categories)) {
    for (const c of categories) {
      const name = typeof c === 'object' ? c?.name : null
      if (name) result.push(getText(name, 'ko'))
    }
  }

  return result.slice(0, 3)
}

function getRegionAndArea(
  address?: any | null,
): { region: string; area: string } {
  if (!address || typeof address !== 'object') {
    return { region: '', area: '' }
  }

  const koAddr = address.ko || address
  const region = koAddr?.address_region || ''
  const area = koAddr?.address_locality || ''

  return { region, area }
}

function getRating(store: Store): number {
  if (store.rating) return store.rating
  if (store.rating_summaries && Array.isArray(store.rating_summaries)) {
    const ratings = store.rating_summaries
      .map((r) => r.rating || 0)
      .filter((r) => r > 0)
    if (ratings.length > 0) {
      return Math.round((ratings.reduce((a, b) => a + b) / ratings.length) * 10) / 10
    }
  }
  return 0
}

function getTodayHours(
  store_opening_hours?: (number | any)[] | null,
): string {
  if (!store_opening_hours || !Array.isArray(store_opening_hours))
    return '정보 없음'

  const today = new Date()
  const dayOfWeek =
    today.getDay() === 0 ? 6 : today.getDay() - 1

  for (const hour of store_opening_hours) {
    if (typeof hour === 'object' && hour?.day_of_week === dayOfWeek) {
      if (hour.closed) return '휴무'
      const open = hour.open_time || ''
      const close = hour.close_time || ''
      if (open && close) return `${open} ~ ${close}`
    }
  }

  return '정보 없음'
}

function getLastOrder(
  store_opening_hours?: (number | any)[] | null,
): string | null {
  if (!store_opening_hours || !Array.isArray(store_opening_hours))
    return null

  const today = new Date()
  const dayOfWeek =
    today.getDay() === 0 ? 6 : today.getDay() - 1

  for (const hour of store_opening_hours) {
    if (typeof hour === 'object' && hour?.day_of_week === dayOfWeek) {
      if (hour.last_order) return hour.last_order
    }
  }

  return null
}

function getOpenState(
  store_opening_hours?: (number | any)[] | null,
): 'open' | 'closed' {
  if (!store_opening_hours || !Array.isArray(store_opening_hours))
    return 'closed'

  const today = new Date()
  const dayOfWeek =
    today.getDay() === 0 ? 6 : today.getDay() - 1

  for (const hour of store_opening_hours) {
    if (typeof hour === 'object' && hour?.day_of_week === dayOfWeek) {
      if (hour.closed) return 'closed'

      const open = hour.open_time || ''
      const close = hour.close_time || ''

      if (!open || !close) return 'closed'

      const now = new Date()
      const [openH, openM] = open.split(':').map(Number)
      const [closeH, closeM] = close.split(':').map(Number)

      const openDate = new Date()
      openDate.setHours(openH, openM, 0, 0)

      const closeDate = new Date()
      closeDate.setHours(closeH, closeM, 0, 0)

      if (closeH < openH) {
        closeDate.setDate(closeDate.getDate() + 1)
      }

      if (now >= openDate && now < closeDate) return 'open'
      return 'closed'
    }
  }

  return 'closed'
}

function getPriceCategory(
  store_price_range?: (number | any)[] | null,
): string {
  if (!store_price_range || !Array.isArray(store_price_range))
    return '정보 없음'

  const priceInfo = store_price_range[0]
  if (!priceInfo || typeof priceInfo !== 'object') return '정보 없음'

  const min = priceInfo.min_price || 0
  const max = priceInfo.max_price || 0

  if (min === 0 && max === 0) return '정보 없음'
  if (max === 0) return `${min}엔`

  return `${min}엔 ~ ${max}엔`
}

export function mapStoreToCard(store: Store, seed?: string): StoreCard {
  const { region, area } = getRegionAndArea(store.address)
  const imageUrl = getImageUrl(store.thumbnail)

  return {
    id: String(store.id),
    imageUrl: imageUrl || undefined,
    name: {
      ko: getText(store.name, 'ko'),
      ja: getText(store.name, 'ja'),
      en: getText(store.name, 'en'),
    },
    region,
    area,
    imageSeed: seed || getText(store.name, 'ko') || 'Store',
    openState: getOpenState(store.store_opening_hours),
    openLabel: getOpenState(store.store_opening_hours) === 'open' ? '영업중' : '휴무',
    todayHours: getTodayHours(store.store_opening_hours),
    lastOrder: getLastOrder(store.store_opening_hours),
    categories: getCategories(store.categories, store.genres),
    crowd: { label: '정보 없음', level: 3 },
    priceCategory: getPriceCategory(store.store_price_range),
    storeCategory: store.slug?.split('-')[0] || 'unknown',
    drinkCategory: '상관없음',
    rating: getRating(store),
    solo: 3,
    talk: 3,
    local: 3,
    tags: [],
    special: [],
    reason: '',
  }
}

export function mapStoresToCards(stores: Store[]): StoreCard[] {
  return stores.map((store) => mapStoreToCard(store))
}
