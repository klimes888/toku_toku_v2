import type { AppLocale } from '@/i18n/locales'
import { generateFeatureInsights } from '@/lib/features/feature-copy-rules'
import type { StoreDetailInfoModel } from '@/components/organisms/store-detail-info-tab'
import type {
  StoreDetailMatchingModel,
  FeatureInsight,
} from '@/components/organisms/store-detail-matching-tab'
import type {
  StoreMenuGroupModel,
  StoreMenuItemModel,
} from '@/components/organisms/store-detail-menu-tab'
import type { PhotoItem } from '@/components/organisms/store-detail-photos-tab'
import type { StoreHeaderModel } from '@/components/organisms/store-detail-header'
import type { StoreReviewModel } from '@/components/organisms/store-detail-reviews-tab'
import type {
  Category,
  FeatureStore,
  Image,
  Menu,
  MenuGroup,
  Payment,
  Seat,
  Store,
  StoreOpeningHour,
  StorePriceRange,
} from '@/types/api'

export type StoreDetailPageModel = {
  store: StoreHeaderModel
  info: StoreDetailInfoModel
  menuGroups: StoreMenuGroupModel[]
  menus: StoreMenuItemModel[]
  reviews: StoreReviewModel[]
  photos: PhotoItem[]
  matching: StoreDetailMatchingModel
}

type RawLocalizedText = Record<string, unknown>

type LocalizedText = { ko: string; ja: string; en: string }

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const

const FEATURE_STORE_STATUS_ORDER: Record<string, number> = {
  approved: 0,
  analyzed: 1,
  draft: 2,
  analyzing: 3,
  rejected: 4,
  failed: 5,
}

function isRecord(value: unknown): value is RawLocalizedText {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function cleanText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value)
  return ''
}

function toLocalizedText(value: unknown, fallback = ''): LocalizedText {
  const fallbackText = fallback.trim()

  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    const text = cleanText(value) || fallbackText
    return { ko: text, ja: text, en: text }
  }

  if (isRecord(value)) {
    const ko = cleanText(value.ko) || fallbackText
    const ja = cleanText(value.ja) || ko || fallbackText
    const en = cleanText(value.en) || ko || ja || fallbackText
    const base = ko || ja || en || fallbackText
    return {
      ko: ko || base,
      ja: ja || base,
      en: en || base,
    }
  }

  return { ko: fallbackText, ja: fallbackText, en: fallbackText }
}

function pickText(locale: AppLocale, text: LocalizedText | undefined) {
  if (!text) return ''
  return text[locale] || text.ko || text.ja || text.en || ''
}

function maybeLocalizedText(value: unknown, fallback = '') {
  return toLocalizedText(value, fallback)
}

type RelationLike<T> =
  | Array<number | T>
  | { docs?: Array<number | T> }
  | null
  | undefined

function relationDocs<T>(relation?: RelationLike<T>): T[] {
  if (!relation) return []
  const items = Array.isArray(relation) ? relation : (relation.docs ?? [])
  return items.filter((doc): doc is T => isRecord(doc))
}

function normalizeImageUrl(src?: string | null) {
  if (!src) return ''
  if (/^(https?:|data:|blob:)/.test(src)) return src
  if (src.startsWith('//')) return `https:${src}`

  const base = process.env.NEXT_PUBLIC_SERVER_URL?.replace(/\/$/, '')
  if (base && src.startsWith('/')) return `${base}${src}`
  if (base) return `${base}/${src.replace(/^\/+/, '')}`
  return src
}

function imageSrc(image?: Image | null) {
  if (!image) return ''
  return normalizeImageUrl(
    image.url ||
      image.thumbnailURL ||
      image.sizes?.xlarge?.url ||
      image.sizes?.large?.url ||
      image.sizes?.small?.url ||
      image.sizes?.thumbnail?.url ||
      '',
  )
}

function imageAlt(image: Image | null | undefined, fallback: string) {
  const caption = maybeLocalizedText(image?.caption, fallback)
  return pickText('ko', caption) || fallback
}

function formatLocalizedPrice(amount?: number | null, fallback = '') {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return fallback
  return `¥${amount.toLocaleString()}`
}

function formatPriceRange(
  range?: { min_price?: number | null; max_price?: number | null } | null,
) {
  if (!range) return ''
  const min = typeof range.min_price === 'number' ? range.min_price : null
  const max = typeof range.max_price === 'number' ? range.max_price : null
  if (min != null && max != null)
    return `¥${min.toLocaleString()} ~ ¥${max.toLocaleString()}`
  if (min != null) return `¥${min.toLocaleString()}+`
  if (max != null) return `~ ¥${max.toLocaleString()}`
  return ''
}

function formatCategoryTitle(category: Category | number, locale: AppLocale) {
  if (typeof category === 'number') return ''
  return (
    pickText(locale, maybeLocalizedText(category.title, category.slug)) ||
    category.slug
  )
}

function formatPaymentLabel(payment: Payment | number) {
  if (typeof payment === 'number') return ''
  return payment.descript || payment.value || payment.type
}

function formatSeatLabel(seat: Seat | number) {
  if (typeof seat === 'number') return ''
  return seat.type
}

function formatLinkFromRaw(value: unknown) {
  const text = cleanText(value)
  if (!text) return ''
  if (/^(https?:|mailto:|tel:)/.test(text)) return text
  return ''
}

function parseCoordinate(value: unknown): number | null {
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

function formatOpenedDate(value: unknown, locale: AppLocale): string {
  const text = cleanText(value)
  if (!text) return '-'

  const date = new Date(text)
  if (Number.isNaN(date.getTime())) return text

  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')

  if (locale === 'en') {
    return `${day}.${month}.${year}`
  }

  return `${year}.${month}.${day}`
}

function normalizeRatings(rating?: number | null) {
  if (typeof rating !== 'number' || Number.isNaN(rating)) return 0
  return Math.max(0, Math.min(5, rating))
}

function normalizePercent(value?: number | null) {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0
  return Math.max(0, Math.min(100, value <= 1 ? value * 100 : value))
}

function deriveBusinessStatus(
  store: Store,
): StoreHeaderModel['business_status'] {
  if (store.is_closed) return 'closed'
  return 'open'
}

function pickFeatureStore(store: Store): FeatureStore | null {
  const docs = relationDocs<FeatureStore>(store.feature_stores)
  if (!docs.length) return null

  return (
    [...docs].sort((a, b) => {
      const left = FEATURE_STORE_STATUS_ORDER[a.status] ?? 99
      const right = FEATURE_STORE_STATUS_ORDER[b.status] ?? 99
      if (left !== right) return left - right
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    })[0] ?? null
  )
}

function featureInsightsFromStore(
  store: Store,
  locale: AppLocale,
): FeatureInsight[] {
  const featureStore = pickFeatureStore(store)
  if (!featureStore) return []

  const generated = generateFeatureInsights(
    (featureStore.feature_scores ?? []) as any,
    { maxItems: 6 },
  )

  if (generated.length) return generated

  const fallback = (featureStore.strong_features ?? [])
    .map((feature, idx) => {
      const title = maybeLocalizedText(feature.label, feature.value)
      const text = pickText(locale, title) || feature.value
      if (!text) return null
      return {
        id: feature.id || `${feature.type}:${feature.value}:${idx}`,
        key: `${feature.type}:${feature.value}`,
        title,
        description: title,
        score: normalizePercent(feature.score ?? 0),
        confidenceScore: 0.6,
      }
    })
    .filter(Boolean) as FeatureInsight[]

  return fallback
}

function buildMatchSummary(store: Store, featureStore: FeatureStore | null) {
  const baseScore =
    normalizePercent(featureStore?.overall_score ?? null) ||
    normalizeRatings(store.rating) * 20
  const matchRate = Math.max(0, Math.min(100, baseScore || 0))

  if (!matchRate) return undefined

  const confidenceScore = normalizePercent(
    featureStore?.confidence_score ?? 0.55,
  )
  const preferenceCompleteness = Math.max(
    25,
    Math.min(100, (featureStore?.feature_scores?.length ?? 0) * 12),
  )

  const grade =
    matchRate >= 90 ? 'S' : matchRate >= 80 ? 'A' : matchRate >= 65 ? 'B' : 'C'

  return {
    matchRate,
    grade,
    confidenceScore,
    preferenceCompleteness,
  } as const
}

function buildAudienceInsights(
  insights: FeatureInsight[],
  locale: AppLocale,
): FeatureInsight[] {
  const preferredTypes = [
    'purpose',
    'drink',
    'mood',
    'food',
    'budget',
    'companions',
  ]
  const out: FeatureInsight[] = []

  for (const type of preferredTypes) {
    const found = insights.find((insight) => insight.key.startsWith(`${type}:`))
    if (!found) continue
    out.push(found)
  }

  if (out.length >= 4) return out.slice(0, 4)
  for (const insight of insights) {
    if (out.some((item) => item.key === insight.key)) continue
    out.push(insight)
    if (out.length >= 4) break
  }

  return out.slice(0, 4).map((insight) => ({
    ...insight,
    title:
      insight.title ||
      toLocalizedText(insight.key, pickText(locale, insight.title)),
  }))
}

function dayLabel(dayOfWeek: string | number) {
  const index = Number(dayOfWeek)
  if (Number.isInteger(index)) {
    if (index >= 0 && index < 7) {
      return DAY_LABELS[index] ?? String(dayOfWeek)
    }

    if (index === 7) return '공휴일'
    if (index === 8) return '공휴일 이전'
    if (index === 9) return '공휴일 이후'
  }
  return String(dayOfWeek)
}

function formatTimeOnly(value: unknown): string {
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

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${String(value.getUTCHours()).padStart(2, '0')}:${String(
      value.getUTCMinutes(),
    ).padStart(2, '0')}`
  }

  return ''
}

function currentDayIndex() {
  const label = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: 'Asia/Tokyo',
  }).format(new Date())
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  }
  return map[label] ?? new Date().getDay()
}

function mapOpeningHours(store: Store) {
  const docs = relationDocs<StoreOpeningHour>(store.store_opening_hours)
  const sorted = [...docs].sort((a, b) => {
    const left = Number(a.day_of_week)
    const right = Number(b.day_of_week)
    if (left !== right) return left - right
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  })

  if (!sorted.length) {
    const weekly: Array<{
      day_label: string
      open: string
      close: string
      last_order: string
      note?: string
    }> = []

    return {
      statusLabel: '시간 정보 없음',
      today: { open: '정보 없음', close: '정보 없음', last_order: '정보 없음' },
      weekly,
    }
  }

  const weekly: Array<{
    day_label: string
    open: string
    close: string
    last_order: string
    note?: string
  }> = sorted.map((row) => {
    const closed = Boolean(row.closed)
    const open = closed ? '-' : formatTimeOnly(row.open_time) || '-'
    const close = closed ? '-' : formatTimeOnly(row.close_time) || '-'
    const lastOrder = closed ? '-' : formatTimeOnly(row.last_order) || '-'
    return {
      day_label: dayLabel(row.day_of_week),
      open,
      close,
      last_order: lastOrder,
      note: closed ? '휴무' : undefined,
    }
  })

  const todayIndex = currentDayIndex()
  const todayRow =
    sorted.find((row) => Number(row.day_of_week) === todayIndex) ?? sorted[0]

  return {
    statusLabel: todayRow?.closed ? '휴무' : '영업 정보',
    today: todayRow
      ? {
          open: todayRow.closed
            ? '-'
            : formatTimeOnly(todayRow.open_time) || '-',
          close: todayRow.closed
            ? '-'
            : formatTimeOnly(todayRow.close_time) || '-',
          last_order: todayRow.closed
            ? '-'
            : formatTimeOnly(todayRow.last_order) || '-',
        }
      : { open: '정보 없음', close: '정보 없음', last_order: '정보 없음' },
    weekly,
  }
}

function mapStoreImages(store: Store) {
  const thumbnailDocs = relationDocs<Image>(store.thumbnail)
  const images = thumbnailDocs
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((image, idx) => {
      const src = imageSrc(image)
      if (!src) return null
      const fallback = store.present_title || `store-${idx + 1}`
      return {
        id: String(image.id),
        alt: imageAlt(image, fallback),
        src,
      }
    })
    .filter(Boolean) as StoreHeaderModel['images']

  if (images.length) return images

  return [
    {
      id: 'placeholder-1',
      alt: store.present_title,
      src: `https://placehold.co/1600x900/png?text=${encodeURIComponent(
        store.present_title || 'store',
      )}`,
    },
  ]
}

function mapStoreCategories(store: Store, locale: AppLocale) {
  const docs = relationDocs<Category>(store.categories)
  const categories = docs
    .map((category) => formatCategoryTitle(category, locale))
    .filter(Boolean)

  return categories
}

function mapStoreMoodTags(
  store: Store,
  insights: FeatureInsight[],
  locale: AppLocale,
) {
  const tags = insights
    .map((insight) => pickText(locale, insight.title))
    .filter(Boolean)

  if (tags.length) return tags.slice(0, 5)

  const categoryTags = mapStoreCategories(store, locale)
  return categoryTags.slice(0, 5)
}

function mapRatingSummaries(store: Store) {
  return (store.rating_summaries ?? [])
    .map((summary) => ({
      service_type: summary.service_type,
      service_url: summary.service_url,
      review_count: summary.review_count ?? 0,
      rating: summary.rating ?? 0,
    }))
    .filter((summary) => Boolean(summary.service_url))
}

function derivePopularity(store: Store) {
  const reviews = mapRatingSummaries(store).reduce(
    (sum, summary) => sum + (summary.review_count ?? 0),
    0,
  )

  if (reviews >= 500) return { label: '매우 인기', level: 5 as const }
  if (reviews >= 200) return { label: '인기', level: 4 as const }
  if (reviews >= 50) return { label: '보통', level: 3 as const }
  if (reviews >= 10) return { label: '한산', level: 2 as const }
  return { label: '조용함', level: 1 as const }
}

function deriveBusinessSummary(store: Store, locale: AppLocale) {
  const summary = maybeLocalizedText(store.summary)
  const descript = maybeLocalizedText(store.descript)

  return {
    summary,
    descript,
    address: {
      formatted: maybeLocalizedText(store.address, ''),
      short_area:
        cleanText(store.address)
          .split(/[,\s·]+/)
          .filter(Boolean)
          .slice(0, 2)
          .join(' ') ||
        store.present_title ||
        '-',
    },
    opened_date: formatOpenedDate(store.opened_date, locale),
    links: {
      website: '',
      instagram: '',
      google:
        store.rating_summaries?.find((item) => item.service_type === 'google')
          ?.service_url || '',
      tabelog:
        store.rating_summaries?.find((item) => item.service_type === 'tabelog')
          ?.service_url || '',
    },
    visit: {
      payments: relationDocs<Payment>(store.payments)
        .map((payment) => formatPaymentLabel(payment))
        .filter(Boolean),
      seats: relationDocs<Seat>(store.seats)
        .map((seat) => formatSeatLabel(seat))
        .filter(Boolean),
      purposes: buildAudienceInsights(
        featureInsightsFromStore(store, locale),
        locale,
      )
        .map((insight) => pickText(locale, insight.title))
        .filter(Boolean),
    },
    cautions: cleanText(store.notice)
      ? cleanText(store.notice)
          .split(/\n+/)
          .map((line) => line.trim())
          .filter(Boolean)
      : [],
    sources: [
      ...(store.rating_summaries?.some((item) => item.service_type === 'google')
        ? ['Google']
        : []),
      ...(store.rating_summaries?.some(
        (item) => item.service_type === 'tabelog',
      )
        ? ['Tabelog']
        : []),
      ...(pickFeatureStore(store) ? ['AI feature store'] : []),
    ],
    business: mapOpeningHours(store),
    recommendation: {
      title: maybeLocalizedText(
        pickFeatureStore(store)?.summary ||
          pickFeatureStore(store)?.recommendation_copy,
      ),
      points: featureInsightsFromStore(store, locale)
        .slice(0, 3)
        .map((insight) => insight.description),
    },
  }
}

function mapMenuGroups(store: Store): StoreMenuGroupModel[] {
  return relationDocs<MenuGroup>(store['menu-groups'])
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((group) => ({
      id: String(group.id),
      order: group.order ?? 0,
      title: maybeLocalizedText(group.name, group.present_title),
      description: group.description
        ? maybeLocalizedText(group.description)
        : undefined,
    }))
}

function mapMenus(store: Store, locale: AppLocale): StoreMenuItemModel[] {
  const groups = relationDocs<MenuGroup>(store['menu-groups'])
  const groupIdMap = new Map<number, string>(
    groups.map((group) => [group.id, String(group.id)]),
  )
  const fallbackGroupId = groups[0] ? String(groups[0].id) : 'default'

  return relationDocs<Menu>(store.menus)
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((menu) => {
      const thumbnail = relationDocs<Image>(menu.thumbnail)[0] ?? null
      const group: string =
        typeof menu.group === 'object' && menu.group
          ? (groupIdMap.get(menu.group.id) ?? String(menu.group.id))
          : menu.group != null
            ? (groupIdMap.get(menu.group as number) ?? String(menu.group))
            : fallbackGroupId

      const images = relationDocs<Image>(menu.thumbnail)
        .map((image) => {
          const src = imageSrc(image)
          if (!src) return null
          return {
            src,
            alt: imageAlt(image, menu.present_title || 'menu'),
          }
        })
        .filter(Boolean) as Array<{ src: string; alt?: string }>

      const categories = (menu.categories ?? [])
        .map((category) =>
          typeof category === 'number'
            ? ''
            : cleanText(category.slug) || formatCategoryTitle(category, locale),
        )
        .filter(Boolean)

      return {
        id: String(menu.id),
        order: menu.order ?? 0,
        group,
        type: menu.type,
        is_signature: Boolean(menu.is_signature),
        is_popular: Boolean(menu.is_popular),
        categories,
        thumbnail: thumbnail
          ? {
              src: imageSrc(thumbnail),
              alt: imageAlt(thumbnail, menu.present_title || 'menu'),
            }
          : null,
        images: images.length ? images : null,
        title: maybeLocalizedText(menu.title, menu.present_title),
        description: menu.description
          ? maybeLocalizedText(menu.description)
          : undefined,
        price_text: menu.price_text || null,
        price_amount: menu.price_amount ?? null,
        currency:
          menu.currency === 'JPY' ||
          menu.currency === 'KRW' ||
          menu.currency === 'USD'
            ? menu.currency
            : null,
        price_note: menu.price_note || null,
      }
    })
}

function mapPhotos(store: Store): PhotoItem[] {
  const photos: PhotoItem[] = []

  for (const image of relationDocs<Image>(store.thumbnail)) {
    const src = imageSrc(image)
    if (!src) continue
    photos.push({
      id: `store-${image.id}`,
      src,
      alt: imageAlt(image, store.present_title || 'store'),
      category: 'store',
      caption: maybeLocalizedText(image.caption, store.present_title),
      source: image.source || null,
      sourceType: image.source_type || null,
      createdAt: image.createdAt,
      order: image.order ?? null,
    })
  }

  for (const menu of relationDocs<Menu>(store.menus)) {
    for (const image of relationDocs<Image>(menu.thumbnail)) {
      const src = imageSrc(image)
      if (!src) continue
      photos.push({
        id: `menu-${menu.id}-${image.id}`,
        src,
        alt: imageAlt(image, menu.present_title || 'menu'),
        category: 'menu',
        caption: maybeLocalizedText(image.caption, menu.present_title),
        source: image.source || 'menu',
        sourceType: image.source_type || 'menu',
        createdAt: image.createdAt,
        order: image.order ?? null,
      })
    }
  }

  for (const seat of relationDocs<Seat>(store.seats)) {
    for (const image of relationDocs<Image>(seat.thumbnail)) {
      const src = imageSrc(image)
      if (!src) continue
      photos.push({
        id: `seat-${seat.id}-${image.id}`,
        src,
        alt: imageAlt(image, seat.present_title || 'seat'),
        category: 'seat',
        caption: maybeLocalizedText(image.caption, seat.present_title),
        source: image.source || 'seat',
        sourceType: image.source_type || 'seat',
        createdAt: image.createdAt,
        order: image.order ?? null,
      })
    }
  }

  return photos.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).slice(0, 24)
}

function mapMatching(
  store: Store,
  locale: AppLocale,
): StoreDetailMatchingModel {
  const featureStore = pickFeatureStore(store)
  const insights = featureInsightsFromStore(store, locale)
  const summary = buildMatchSummary(store, featureStore)

  const weakFeatures: FeatureInsight[] = (
    featureStore?.weak_features ?? []
  ).map((feature, idx) => {
    const title = toLocalizedText(
      feature.reason || feature.value,
      feature.value,
    )
    return {
      id: feature.id || `weak:${feature.type}:${feature.value}:${idx}`,
      key: `${feature.type}:${feature.value}`,
      title,
      description: title,
      score: 35,
      confidenceScore: 0.35,
    }
  })

  return {
    isLoggedIn: false,
    storeStrongFeatures: insights.slice(0, 6),
    recommendationReasons: insights
      .slice(0, 3)
      .map((insight) => pickText(locale, insight.description))
      .filter(Boolean),
    forWho: buildAudienceInsights(insights, locale),
    audienceGenderRatio: null,
    matchSummary: summary,
    personalReasons: [],
    categoryScores: [],
    radarData: [],
    matchedFeatures: insights.slice(0, 4),
    mismatchFeatures: weakFeatures,
    loginCta: {
      title: {
        ko: '로그인하고 개인 매칭을 확인해보세요',
        ja: 'ログインして個人マッチングを確認',
        en: 'Log in to see your personal match',
      },
      description: {
        ko: '내 취향 데이터를 연결하면 이 매장과의 궁합을 더 정확하게 보여드려요.',
        ja: '好みデータをつなぐと、この店との相性をより正確に表示します。',
        en: 'Connect your preference data to see a more precise match.',
      },
      buttonLabel: {
        ko: '로그인하기',
        ja: 'ログイン',
        en: 'Log in',
      },
    },
  }
}

function deriveStoreHeader(store: Store, locale: AppLocale): StoreHeaderModel {
  console.log('store 111', store)
  const insights = featureInsightsFromStore(store, locale)
  const ratingSummaries = mapRatingSummaries(store)
  const priceRange = relationDocs<StorePriceRange>(store.store_price_range)[0]

  return {
    id: String(store.id),
    images: mapStoreImages(store),
    present_title: store.present_title,
    name: maybeLocalizedText(store.name, store.present_title),
    categories: mapStoreCategories(store, locale),
    location_summary:
      cleanText(store.address)
        .split(/[,\s·]+/)
        .filter(Boolean)
        .slice(0, 2)
        .join(' ') ||
      store.present_title ||
      '-',
    price_per_person:
      store.price_avg ||
      formatPriceRange(priceRange) ||
      formatLocalizedPrice(store.avg_price) ||
      '정보 없음',
    solo_level: Math.max(
      1,
      Math.min(
        5,
        insights.find((item) => item.key.startsWith('purpose:')) ? 4 : 3,
      ),
    ),
    mood_tags: mapStoreMoodTags(store, insights, locale),
    rating: normalizeRatings(store.rating),
    rating_summaries: ratingSummaries,
    business_status: deriveBusinessStatus(store),
    popularity_now: derivePopularity(store),
    ai_summary: maybeLocalizedText(store.summary),
    telephone: store.telephone || undefined,
  }
}

function deriveStoreInfo(
  store: Store,
  locale: AppLocale,
  header: StoreHeaderModel,
): StoreDetailInfoModel {
  const business = deriveBusinessSummary(store, locale)
  const website = formatLinkFromRaw(
    isRecord(store.sns)
      ? store.sns.website || store.sns.homepage || store.sns.url
      : null,
  )
  const instagram = formatLinkFromRaw(
    isRecord(store.sns)
      ? store.sns.instagram || store.sns.instagram_url || store.sns.insta
      : null,
  )

  return {
    ...header,
    descript: business.descript,
    address: business.address,
    coordinates: {
      lat: parseCoordinate(store.lat),
      lng: parseCoordinate(store.lng),
    },
    opened_date: business.opened_date,
    links: {
      website,
      instagram,
      google: business.links.google,
      tabelog: business.links.tabelog,
    },
    visit: business.visit,
    cautions: business.cautions,
    sources: business.sources,
    business: {
      status_label: business.business.statusLabel,
      today: business.business.today,
      weekly: business.business.weekly,
    },
    recommendation: business.recommendation,
  }
}

export function buildStoreDetailPageData(
  store: Store,
  locale: AppLocale,
): StoreDetailPageModel {
  const header = deriveStoreHeader(store, locale)

  return {
    store: header,
    info: deriveStoreInfo(store, locale, header),
    menuGroups: mapMenuGroups(store),
    menus: mapMenus(store, locale),
    reviews: [],
    photos: mapPhotos(store),
    matching: mapMatching(store, locale),
  }
}
