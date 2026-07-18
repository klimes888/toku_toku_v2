import type { Endpoint } from 'payload'
import { sql } from '@payloadcms/db-postgres/drizzle'
import type { FeatureUser } from '@/payload-types'

import {
  categories as categoriesTable,
  feature_stores as featureStoresTable,
  genres as genresTable,
  location_categories as locationCategoriesTable,
  ranking_segments as rankingSegmentsTable,
  store_rankings as storeRankingsTable,
  store_opening_hours as storeOpeningHoursTable,
  stores as storesTable,
  stores_rels as storesRelsTable,
} from '@/payload-generated-schema'
import { rewritePublicImageUrls } from '@/lib/public-image-url'
import {
  calculateStoreMatchScore,
  getFeatureStoreMatchVector,
  getFeatureUserMatchVector,
  rankStoresForMatchDiscovery,
} from '../engines/match-vector'

type SpecialFilterType = 'category' | 'feature'

type SpecialFilterRule = {
  featureKeys?: string[]
  key: string
  minScore: number
  taxonomyTerms?: string[]
  type: SpecialFilterType
}

const SPECIAL_FILTER_RULES: SpecialFilterRule[] = [
  {
    key: 'yatai',
    minScore: 7,
    type: 'category',
    taxonomyTerms: ['yatai', '屋台', '포장마차'],
  },
  {
    key: 'tachinomi',
    minScore: 7,
    type: 'category',
    taxonomyTerms: ['tachinomi', '立ち飲み', 'standing bar'],
  },
  {
    key: 'snack_bar',
    minScore: 7,
    type: 'category',
    taxonomyTerms: ['snack_bar', 'snack bar', 'スナック', '스낵바'],
  },
  { key: 'hidden', minScore: 7, type: 'feature', featureKeys: ['mood:hidden'] },
  {
    key: 'low_price',
    minScore: 7,
    type: 'feature',
    featureKeys: ['budget:low_price'],
  },
  { key: 'retro', minScore: 7, type: 'feature', featureKeys: ['mood:retro'] },
  {
    key: 'drink_alone',
    minScore: 7,
    type: 'feature',
    featureKeys: ['purpose:drink_alone'],
  },
  {
    key: 'meet_people:opposite_sex_talk',
    minScore: 7,
    type: 'feature',
    featureKeys: ['purpose:meet_people', 'purpose:opposite_sex_talk'],
  },
]

const SPECIAL_FILTER_RULE_BY_KEY = new Map(
  SPECIAL_FILTER_RULES.map((rule) => [rule.key, rule]),
)

const STORE_CATEGORY_SEARCH_TERMS: Record<string, string[]> = {
  전체: [],
  이자카야: ['izakaya', '居酒屋', '이자카야'],
  야키토리: ['yakitori', '焼き鳥', '야키토리'],
  선술집: ['bar_pub', 'bar pub', 'bar-pub', 'bar', 'pub', '선술집'],
  사케바: ['sake_izakaya', 'sake izakaya', '사케바'],
}

const DRINK_CATEGORY_SEARCH_TERMS: Record<string, string[]> = {
  전체: [],
  사케: ['rice_wine', 'sake', 'nihonshu', '日本酒', '사케'],
  하이볼: ['highball', '하이볼', 'ハイボール'],
  맥주: ['beer', '맥주', 'ビール'],
  소주: ['asian_spirits', 'soju', 'shochu', '소주'],
  와인: ['wine', '와인', 'ワイン'],
}

function readInt(value: string | null, fallback: number): number {
  if (!value) return fallback
  const n = Number.parseInt(value, 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

function readString(value: string | null): string | null {
  const v = value?.trim()
  return v ? v : null
}

function readFilterValue(value: string | null): string | null {
  const v = readString(value)
  return !v || v === '전체' ? null : v
}

function splitCsv(value: string | null): string[] {
  if (!value) return []
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function buildTaxonomySearchClause(terms: string[]): ReturnType<typeof sql> {
  const normalizedTerms = terms
    .map((term) => term.trim().toLowerCase())
    .filter(Boolean)

  if (!normalizedTerms.length) return sql`false`

  const clauses = normalizedTerms.map((term) => {
    const pattern = `%${term}%`
    return sql`exists (
      select 1
      from ${storesRelsTable}
      left join ${categoriesTable} c on c.id = ${storesRelsTable.categoriesID}
      left join ${genresTable} g on g.id = ${storesRelsTable.genresID}
      where ${storesRelsTable.parent} = ${storesTable.id}
        and (
          (${storesRelsTable.categoriesID} is not null and (
            lower(coalesce(c.slug, '')) like ${pattern}
            or lower(coalesce(c.full_path, '')) like ${pattern}
            or lower(coalesce(c.title ->> 'ko', '')) like ${pattern}
            or lower(coalesce(c.title ->> 'ja', '')) like ${pattern}
            or lower(coalesce(c.title ->> 'en', '')) like ${pattern}
          ))
          or
          (${storesRelsTable.genresID} is not null and (
            lower(coalesce(g.slug, '')) like ${pattern}
            or lower(coalesce(g.title ->> 'ko', '')) like ${pattern}
            or lower(coalesce(g.title ->> 'ja', '')) like ${pattern}
            or lower(coalesce(g.title ->> 'en', '')) like ${pattern}
          ))
        )
    )`
  })

  return clauses.length === 1
    ? clauses[0]!
    : clauses.reduce((left, right) => sql`${left} OR ${right}`)
}

function parseSort(sortRaw: string | null): {
  columnSql: ReturnType<typeof sql>
  directionSql: ReturnType<typeof sql>
} {
  const normalized = sortRaw?.trim()
  if (normalized === 'latest' || normalized === 'match') {
    return {
      columnSql: sql`${storesTable.updatedAt}`,
      directionSql: sql.raw('desc'),
    }
  }

  const raw = sortRaw?.trim() || '-updatedAt'
  const desc = raw.startsWith('-')
  const field = (desc ? raw.slice(1) : raw) || 'createdAt'

  const column =
    field === 'createdAt'
      ? storesTable.createdAt
      : field === 'updatedAt'
        ? storesTable.updatedAt
        : field === 'rating'
          ? storesTable.rating
          : storesTable.createdAt

  return {
    columnSql: sql`${column}`,
    directionSql: sql.raw(desc ? 'desc' : 'asc'),
  }
}

type StorePopularitySnapshot = {
  calculated_at: string | null
  rank: number | null
  score: number | null
  trend_consecutive_growth_days: number | null
  trend_direction: string | null
  trend_ratio: number | null
}

function readNumberOrNull(value: unknown): number | null {
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

async function loadPopularitySnapshotsByStore(args: {
  ids: Array<number | string>
  req: Parameters<Endpoint['handler']>[0]
}) {
  const db = args.req.payload.db?.drizzle
  const map = new Map<string, StorePopularitySnapshot>()
  if (!db || args.ids.length === 0) return map

  const storeIds = args.ids
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value))

  if (!storeIds.length) return map

  const result = await db.execute(
    sql`
      SELECT
        sr.store_id AS store_id,
        sr.rank AS rank,
        sr.score AS score,
        sr.calculated_at AS calculated_at,
        sr.trend_ratio AS trend_ratio,
        sr.trend_direction AS trend_direction,
        sr.trend_consecutive_growth_days AS trend_consecutive_growth_days
      FROM ${storeRankingsTable} sr
      INNER JOIN ${rankingSegmentsTable} rs
        ON rs.id = sr.segment_id
      INNER JOIN ${storesTable}
        ON ${storesTable.id} = sr.store_id
      WHERE sr.store_id IN (${sql.raw(storeIds.join(','))})
        AND rs.name = 'global'
        AND rs.is_active = true
        AND sr.tenant_id = ${storesTable.tenant_id}
    `,
  )

  for (const row of result.rows ?? []) {
    const storeId = (row as any)?.store_id
    if (storeId == null) continue

    map.set(String(storeId), {
      calculated_at:
        typeof (row as any)?.calculated_at === 'string'
          ? (row as any).calculated_at
          : null,
      rank: readNumberOrNull((row as any)?.rank),
      score: readNumberOrNull((row as any)?.score),
      trend_consecutive_growth_days: readNumberOrNull(
        (row as any)?.trend_consecutive_growth_days,
      ),
      trend_direction:
        typeof (row as any)?.trend_direction === 'string'
          ? (row as any).trend_direction
          : null,
      trend_ratio: readNumberOrNull((row as any)?.trend_ratio),
    })
  }

  return map
}

async function getCurrentFeatureUser(req: Parameters<Endpoint['handler']>[0]) {
  if (req.user?.id == null) return null

  const profilesResult = await req.payload.find({
    collection: 'profiles',
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: true,
    req,
    where: {
      user: {
        equals: Number(req.user.id),
      },
    },
  })

  const profile = profilesResult.docs?.[0]
  const profileId =
    typeof profile?.id === 'number' || typeof profile?.id === 'string'
      ? profile.id
      : null
  if (profileId == null) return null

  const featureUsersResult = await req.payload.find({
    collection: 'feature_users',
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: true,
    req,
    sort: '-updatedAt',
    where: {
      profile: {
        equals: profileId,
      },
    },
  })

  const featureUser = featureUsersResult.docs?.[0]
  if (!featureUser) return null

  return {
    match_vector: (featureUser as FeatureUser).match_vector,
  }
}

async function getSortedStoreIdsByMatch(args: {
  req: Parameters<Endpoint['handler']>[0]
  ids: Array<number | string>
  matchVector?: Record<string, number> | null
}) {
  const featureUser = args.matchVector
    ? { match_vector: args.matchVector }
    : await getCurrentFeatureUser(args.req)
  const userVector = getFeatureUserMatchVector(
    featureUser as Pick<FeatureUser, 'match_vector'> | null,
  )
  if (Object.keys(userVector).length === 0) {
    return {
      ids: args.ids,
      matchScoreById: new Map<string, number>(),
    }
  }

  const featureStores = await args.req.payload.find({
    collection: 'feature_stores',
    depth: 0,
    limit: args.ids.length,
    pagination: false,
    overrideAccess: true,
    req: args.req,
    where: {
      store: {
        in: args.ids as any,
      },
    },
  })

  const scoreById = new Map<string, number>()
  for (const featureStore of featureStores.docs ?? []) {
    const storeValue = (featureStore as any)?.store
    const storeId =
      typeof storeValue === 'number' || typeof storeValue === 'string'
        ? String(storeValue)
        : typeof storeValue === 'object' && storeValue?.id != null
          ? String(storeValue.id)
          : null

    if (!storeId) continue

    const storeVector = getFeatureStoreMatchVector(featureStore as any)
    const score = calculateStoreMatchScore({
      userVector,
      storeVector,
    })
    if (score != null) {
      scoreById.set(storeId, score)
    }
  }

  const { ids: sortedIds } = rankStoresForMatchDiscovery({
    baseScores: scoreById,
    ids: args.ids,
    userSeed: String(args.req.user?.id ?? 'guest'),
  })

  return {
    ids: sortedIds,
    matchScoreById: scoreById,
  }
}

function combineWithAnd(parts: ReturnType<typeof sql>[]) {
  if (parts.length === 0) return sql`true`
  return parts.reduce((left, right) => sql`${left} AND ${right}`)
}

function buildTaxonomyMatchClause(value: string): ReturnType<typeof sql> {
  return buildTaxonomySearchClause([value])
}

function buildLocationCategoryClause(value: string): ReturnType<typeof sql> {
  const pattern = `%${value.trim().toLowerCase()}%`
  return sql`exists (
    select 1
    from ${storesRelsTable}
    inner join ${locationCategoriesTable} lc
      on lc.id = ${storesRelsTable['location-categoriesID']}
    where ${storesRelsTable.parent} = ${storesTable.id}
      and (
        lower(coalesce(lc.slug, '')) like ${pattern}
        or lower(coalesce(lc.full_path, '')) like ${pattern}
        or lower(coalesce(lc.title ->> 'ko', '')) like ${pattern}
        or lower(coalesce(lc.title ->> 'ja', '')) like ${pattern}
        or lower(coalesce(lc.title ->> 'en', '')) like ${pattern}
      )
  )`
}

function buildSearchWhere(search: string): ReturnType<typeof sql> {
  const pattern = `%${search.toLowerCase()}%`
  return sql`(
    lower(coalesce(${storesTable.search_text} ->> 'ko', '')) like ${pattern}
    OR lower(coalesce(${storesTable.search_text} ->> 'ja', '')) like ${pattern}
    OR lower(coalesce(${storesTable.search_text} ->> 'en', '')) like ${pattern}
    OR lower(coalesce(${storesTable.present_title}, '')) like ${pattern}
    OR ${buildTaxonomyMatchClause(search)}
  )`
}

function buildPriceClause(priceCategory: string): ReturnType<typeof sql> {
  const column = storesTable.avg_price
  switch (priceCategory) {
    case '0엔 ~ 1,000엔':
      return sql`(${column} is not null and ${column} < 1000)`
    case '1,000엔 ~ 3,000엔':
      return sql`(${column} is not null and ${column} >= 1000 and ${column} < 3000)`
    case '3,000엔 ~ 5,000엔':
      return sql`(${column} is not null and ${column} >= 3000 and ${column} < 5000)`
    case '5,000엔 ~ 10,000엔':
      return sql`(${column} is not null and ${column} >= 5000 and ${column} < 10000)`
    case '1만엔 ~ 5만엔':
      return sql`(${column} is not null and ${column} >= 10000 and ${column} < 50000)`
    case '5만엔 이상':
      return sql`(${column} is not null and ${column} >= 50000)`
    default:
      return sql`true`
  }
}

function buildPriceRangeClause(args: {
  priceMax: number | null
  priceMin: number | null
}): ReturnType<typeof sql> {
  const column = storesTable.avg_price
  const min = typeof args.priceMin === 'number' ? args.priceMin : null
  const max = typeof args.priceMax === 'number' ? args.priceMax : null

  if (min == null && max == null) return sql`true`

  const normalizedMin = min != null ? Math.max(0, min) : null
  const normalizedMax = max != null ? Math.max(0, max) : null

  if (normalizedMin != null && normalizedMax != null) {
    const lower = Math.min(normalizedMin, normalizedMax)
    const upper = Math.max(normalizedMin, normalizedMax)
    return sql`(${column} is not null and ${column} >= ${lower} and ${column} <= ${upper})`
  }

  if (normalizedMin != null) {
    return sql`(${column} is not null and ${column} >= ${normalizedMin})`
  }

  return sql`(${column} is not null and ${column} <= ${normalizedMax})`
}

function buildSpecialClause(key: string): ReturnType<typeof sql> | null {
  const rule = SPECIAL_FILTER_RULE_BY_KEY.get(key)
  if (!rule) return null

  if (rule.type === 'category') {
    return buildTaxonomySearchClause(rule.taxonomyTerms ?? [rule.key])
  }

  const threshold = Math.max(0, Math.min(1, rule.minScore / 10))
  const featureKeys = rule.featureKeys ?? [rule.key]
  const featureConditions = featureKeys.map(
    (featureKey) =>
      sql`coalesce((${featureStoresTable.match_vector} ->> ${featureKey})::numeric, 0) >= ${threshold}`,
  )

  return sql`exists (
    select 1
    from ${featureStoresTable}
    where ${featureStoresTable.store} = ${storesTable.id}
      and ${combineWithAnd(featureConditions)}
  )`
}

function buildWhereClause(args: {
  drinkCategory: string | null
  locationCategory: string | null
  openState: string
  priceMax: number | null
  priceCategory: string
  priceMin: number | null
  query: string | null
  specials: string[]
  storeCategory: string | null
}) {
  const clauses: ReturnType<typeof sql>[] = []

  if (args.query) {
    clauses.push(buildSearchWhere(args.query))
  }

  if (args.locationCategory) {
    clauses.push(buildLocationCategoryClause(args.locationCategory))
  }

  if (args.storeCategory) {
    const clause = buildTaxonomySearchClause(
      STORE_CATEGORY_SEARCH_TERMS[args.storeCategory] ?? [args.storeCategory],
    )
    if (clause) clauses.push(clause)
  }

  if (args.drinkCategory) {
    const clause = buildTaxonomySearchClause(
      DRINK_CATEGORY_SEARCH_TERMS[args.drinkCategory] ?? [args.drinkCategory],
    )
    if (clause) clauses.push(clause)
  }

  if (args.priceMin != null || args.priceMax != null) {
    clauses.push(
      buildPriceRangeClause({
        priceMin: args.priceMin,
        priceMax: args.priceMax,
      }),
    )
  } else if (args.priceCategory !== '전체') {
    clauses.push(buildPriceClause(args.priceCategory))
  }

  for (const special of args.specials) {
    const clause = buildSpecialClause(special)
    if (clause) {
      clauses.push(clause)
    }
  }

  return combineWithAnd(clauses)
}

function buildTrendingWhereClause(): ReturnType<typeof sql> {
  return sql`exists (
    select 1
    from ${storeRankingsTable} sr
    inner join ${rankingSegmentsTable} rs
      on rs.id = sr.segment_id
    where sr.store_id = ${storesTable.id}
      and rs.name = 'global'
      and rs.is_active = true
      and sr.tenant_id = ${storesTable.tenant_id}
      and sr.trend_direction = 'up'
      and coalesce(sr.trend_ratio, 0) >= 1.15
  )`
}

function hasActiveDiscoveryFilters(args: {
  drinkCategory: string | null
  locationCategory: string | null
  openState: string
  priceMax: number | null
  priceCategory: string
  priceMin: number | null
  query: string | null
  specials: string[]
  storeCategory: string | null
}) {
  return Boolean(
    args.query ||
    args.locationCategory ||
    args.storeCategory ||
    args.drinkCategory ||
    args.priceCategory !== '전체' ||
    args.priceMin != null ||
    args.priceMax != null ||
    args.openState !== 'all' ||
    args.specials.length > 0,
  )
}

type StoreOpenState =
  | 'open'
  | 'closing_soon'
  | 'opening_soon'
  | 'break_time'
  | 'closed'
  | 'day_off'

type StoreOpeningHourLike = {
  closed?: boolean | null
  close_time?: string | null
  day_of_week?: string | number | null
  open_time?: string | null
  store?: number | { id?: number | string | null } | null
}

function getDayOfWeekIndex(dayOfWeek: string | number | undefined): number {
  if (typeof dayOfWeek === 'number') return dayOfWeek
  if (typeof dayOfWeek === 'string' && /^\d+$/.test(dayOfWeek)) {
    const n = Number.parseInt(dayOfWeek, 10)
    return Number.isFinite(n) ? n : -1
  }
  return -1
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
  }

  return ''
}

function getStoreId(value: StoreOpeningHourLike['store']): string | null {
  if (typeof value === 'number' || typeof value === 'string') {
    return String(value)
  }
  if (typeof value === 'object' && value && value.id != null) {
    return String(value.id)
  }
  return null
}

function getOpeningRangeMinutes(
  hour: StoreOpeningHourLike,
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
  store_opening_hours: StoreOpeningHourLike[],
  now: Date = new Date(),
): Array<{ open: number; close: number }> {
  if (!store_opening_hours.length) return []
  const today = now.getDay()

  return store_opening_hours
    .filter(
      (hour) =>
        typeof hour === 'object' &&
        getDayOfWeekIndex(hour?.day_of_week ?? undefined) === today,
    )
    .map(getOpeningRangeMinutes)
    .filter((range): range is { open: number; close: number } => Boolean(range))
    .sort((a, b) => a.open - b.open)
}

function hasTodayClosedRecord(
  store_opening_hours: StoreOpeningHourLike[],
  now: Date = new Date(),
): boolean {
  if (!store_opening_hours.length) return false
  const today = now.getDay()

  return store_opening_hours.some(
    (hour) =>
      typeof hour === 'object' &&
      getDayOfWeekIndex(hour?.day_of_week ?? undefined) === today &&
      Boolean(hour.closed),
  )
}

function getOpenStateFromHours(
  store_opening_hours: StoreOpeningHourLike[],
): StoreOpenState {
  const now = new Date()
  const ranges = getTodayOpeningRanges(store_opening_hours, now)
  if (ranges.length === 0) {
    return hasTodayClosedRecord(store_opening_hours, now) ? 'day_off' : 'closed'
  }

  const currentMinutes = now.getHours() * 60 + now.getMinutes()

  for (const range of ranges) {
    const normalizedCurrent =
      range.open >= 24 * 60 && currentMinutes < range.close % (24 * 60)
        ? currentMinutes + 24 * 60
        : currentMinutes

    if (normalizedCurrent >= range.open && normalizedCurrent < range.close) {
      const minutesUntilClose = range.close - normalizedCurrent
      return minutesUntilClose <= 30 ? 'closing_soon' : 'open'
    }
  }

  const nextRange = ranges.find((range) => currentMinutes < range.open)
  if (nextRange) {
    const minutesUntilOpen = nextRange.open - currentMinutes
    if (minutesUntilOpen <= 30) return 'opening_soon'

    const previousRange = [...ranges]
      .reverse()
      .find((range) => currentMinutes >= range.close)

    if (previousRange) return 'break_time'
    return 'closed'
  }

  return 'closed'
}

function isOpenFilterMatch(args: {
  openState: string
  storeId: string
  hoursByStore: Map<string, StoreOpeningHourLike[]>
}) {
  const hours = args.hoursByStore.get(args.storeId) ?? []
  const state = getOpenStateFromHours(hours)

  if (args.openState === 'open') {
    return hours.length === 0 || state === 'open' || state === 'closing_soon'
  }

  return state !== 'open'
}

async function logSpecialFilterDiagnostics(args: {
  db: any
  specials: string[]
}) {
  for (const special of args.specials) {
    const clause = buildSpecialClause(special)
    if (!clause) {
      continue
    }

    const countRows = await args.db.execute(
      sql`SELECT COUNT(*)::int as count FROM ${storesTable} WHERE ${clause}`,
    )
    const sampleRows = await args.db.execute(
      sql`SELECT ${storesTable.id} as id
          FROM ${storesTable}
          WHERE ${clause}
          ORDER BY ${storesTable.updatedAt} DESC
          LIMIT 5`,
    )

  }
}

async function loadOpeningHoursByStore(args: {
  ids: Array<number | string>
  req: Parameters<Endpoint['handler']>[0]
}) {
  if (args.ids.length === 0) return new Map<string, StoreOpeningHourLike[]>()

  const db = args.req.payload.db?.drizzle
  if (!db) return new Map<string, StoreOpeningHourLike[]>()

  const storeIds = args.ids
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value))

  if (!storeIds.length) return new Map<string, StoreOpeningHourLike[]>()

  const result = await db.execute(
    sql.raw(`
    select
      id,
      store_id as store,
      day_of_week,
      open_time,
      close_time,
      closed
    from store_opening_hours
    where store_id in (${storeIds.join(',')})
  `),
  )

  const hoursByStore = new Map<string, StoreOpeningHourLike[]>()
  for (const row of result.rows ?? []) {
    const storeId = getStoreId((row as any)?.store)
    if (!storeId) continue
    const list = hoursByStore.get(storeId) ?? []
    list.push(row as StoreOpeningHourLike)
    hoursByStore.set(storeId, list)
  }

  return hoursByStore
}

async function logOpenStateDiagnostics(args: {
  ids: Array<number | string>
  req: Parameters<Endpoint['handler']>[0]
  openState: string
}) {
  if (args.openState !== 'open' && args.openState !== 'closed') return

  if (args.ids.length === 0) {
    return
  }

  const hoursByStore = await loadOpeningHoursByStore(args)

  const matchedIds = args.ids.filter((id) => {
    return isOpenFilterMatch({
      openState: args.openState,
      storeId: String(id),
      hoursByStore,
    })
  })

}

export const publicStoresListEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public',
  method: 'get',
  handler: async (req) => {
    if (!req?.url) throw Error('store public no url')

    const url = new URL(req.url)
    const page = readInt(url.searchParams.get('page'), 1)
    const limit = readInt(url.searchParams.get('limit'), 20)
    const sort = readString(url.searchParams.get('sort')) ?? 'latest'
    const query =
      readString(url.searchParams.get('search')) ??
      readString(url.searchParams.get('q'))
    const rawMatchVector =
      readString(url.searchParams.get('matchVector')) ??
      readString(url.searchParams.get('match_vector'))
    const matchVector = (() => {
      if (!rawMatchVector) return null
      try {
        const parsed = JSON.parse(rawMatchVector)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return null
        }
        return parsed as Record<string, number>
      } catch {
        return null
      }
    })()
    const locationCategory = readFilterValue(url.searchParams.get('location'))
    const storeCategory = readFilterValue(url.searchParams.get('storeCategory'))
    const drinkCategory = readFilterValue(url.searchParams.get('drink'))
    const priceCategory = readString(url.searchParams.get('price')) ?? '전체'
    const priceMinRaw = readString(url.searchParams.get('priceMin'))
    const priceMaxRaw = readString(url.searchParams.get('priceMax'))
    const priceMin = priceMinRaw != null ? Number(priceMinRaw) : null
    const priceMax = priceMaxRaw != null ? Number(priceMaxRaw) : null
    const openState = readString(url.searchParams.get('open')) ?? 'all'
    const specials = splitCsv(readString(url.searchParams.get('special')))
    const isMatchSort = sort === 'match'
    const isPopularSort = sort === 'popular'
    const isTrendingSort = sort === 'trending'
    const hasFilters = hasActiveDiscoveryFilters({
      drinkCategory,
      locationCategory,
      openState,
      priceMax: Number.isFinite(priceMax ?? NaN) ? priceMax : null,
      priceCategory,
      priceMin: Number.isFinite(priceMin ?? NaN) ? priceMin : null,
      query,
      specials,
      storeCategory,
    })

    if (!isMatchSort && !hasFilters && !isPopularSort && !isTrendingSort) {
      const result = await req.payload.find({
        collection: 'stores',
        page,
        limit,
        sort: sort === 'latest' ? '-updatedAt' : sort,
        depth: 1,
        overrideAccess: true,
        req,
      })

      return Response.json(
        {
          ...result,
          docs: rewritePublicImageUrls(result.docs),
        },
        { status: 200 },
      )
    }

    const offset = (page - 1) * limit
    const { columnSql, directionSql } = parseSort(sort)
    const whereSql = buildWhereClause({
      drinkCategory,
      locationCategory,
      openState,
      priceMax: Number.isFinite(priceMax ?? NaN) ? priceMax : null,
      priceCategory,
      priceMin: Number.isFinite(priceMin ?? NaN) ? priceMin : null,
      query,
      specials,
      storeCategory,
    })

    const db = req.payload.db?.drizzle
    if (!db) {
      return Response.json(
        {
          message: 'Database adapter is not ready (missing drizzle instance).',
        },
        { status: 500 },
      )
    }

    const effectiveWhereSql = isTrendingSort
      ? sql`${whereSql} AND ${buildTrendingWhereClause()}`
      : whereSql

    const countRows = await db.execute(
      sql`SELECT COUNT(*)::int as count FROM ${storesTable} WHERE ${effectiveWhereSql}`,
    )
    let totalDocs = Number(countRows?.rows?.[0]?.count ?? 0)

    const idRows = isPopularSort
      ? await db.execute(
          sql`
            SELECT ${storesTable.id} as id
            FROM ${storesTable}
            WHERE ${whereSql}
            ORDER BY
              CASE
                WHEN (
                  SELECT sr.rank
                  FROM ${storeRankingsTable} sr
                  INNER JOIN ${rankingSegmentsTable} rs
                    ON rs.id = sr.segment_id
                  WHERE sr.store_id = ${storesTable.id}
                    AND rs.name = 'global'
                    AND rs.is_active = true
                    AND sr.tenant_id = ${storesTable.tenant_id}
                  LIMIT 1
                ) IS NULL THEN 1
                ELSE 0
              END ASC,
              (
                SELECT sr.rank
                FROM ${storeRankingsTable} sr
                INNER JOIN ${rankingSegmentsTable} rs
                  ON rs.id = sr.segment_id
                WHERE sr.store_id = ${storesTable.id}
                  AND rs.name = 'global'
                  AND rs.is_active = true
                  AND sr.tenant_id = ${storesTable.tenant_id}
                LIMIT 1
              ) ASC,
              (
                SELECT sr.score
                FROM ${storeRankingsTable} sr
                INNER JOIN ${rankingSegmentsTable} rs
                  ON rs.id = sr.segment_id
                WHERE sr.store_id = ${storesTable.id}
                  AND rs.name = 'global'
                  AND rs.is_active = true
                  AND sr.tenant_id = ${storesTable.tenant_id}
                LIMIT 1
              ) DESC,
              ${storesTable.updatedAt} DESC
          `,
        )
      : isTrendingSort
        ? await db.execute(
            sql`
              SELECT ${storesTable.id} as id
              FROM ${storesTable}
              WHERE ${effectiveWhereSql}
              ORDER BY
                (
                  SELECT sr.trend_ratio
                  FROM ${storeRankingsTable} sr
                  INNER JOIN ${rankingSegmentsTable} rs
                    ON rs.id = sr.segment_id
                  WHERE sr.store_id = ${storesTable.id}
                    AND rs.name = 'global'
                    AND rs.is_active = true
                    AND sr.tenant_id = ${storesTable.tenant_id}
                    AND sr.trend_direction = 'up'
                    AND coalesce(sr.trend_ratio, 0) >= 1.15
                  LIMIT 1
                ) DESC,
                (
                  SELECT sr.rank
                  FROM ${storeRankingsTable} sr
                  INNER JOIN ${rankingSegmentsTable} rs
                    ON rs.id = sr.segment_id
                  WHERE sr.store_id = ${storesTable.id}
                    AND rs.name = 'global'
                    AND rs.is_active = true
                    AND sr.tenant_id = ${storesTable.tenant_id}
                    AND sr.trend_direction = 'up'
                    AND coalesce(sr.trend_ratio, 0) >= 1.15
                  LIMIT 1
                ) ASC,
                ${storesTable.updatedAt} DESC
            `,
          )
      : await db.execute(
          sql`SELECT ${storesTable.id} as id
              FROM ${storesTable}
              WHERE ${effectiveWhereSql}
              ORDER BY ${columnSql} ${directionSql}`,
        )

    if (specials.length > 0) {
      await logSpecialFilterDiagnostics({ db, specials })
    }

    const allIds = (idRows?.rows ?? [])
      .map((row: any) => row?.id)
      .filter(
        (value: any) => typeof value === 'number' || typeof value === 'string',
      )

    let filteredIds = allIds
    if (openState === 'open' || openState === 'closed') {
      await logOpenStateDiagnostics({ req, ids: allIds, openState })
      const hoursByStore = await loadOpeningHoursByStore({ ids: allIds, req })

      filteredIds = allIds.filter((id) => {
        return isOpenFilterMatch({
          openState,
          storeId: String(id),
          hoursByStore,
        })
      })

      totalDocs = filteredIds.length
    }

    const totalPages = Math.max(1, Math.ceil(totalDocs / limit))

    const { ids: sortedIds, matchScoreById } = isMatchSort
      ? await getSortedStoreIdsByMatch({
          req,
          ids: filteredIds,
          matchVector,
        })
      : {
        ids: filteredIds,
          matchScoreById: new Map<string, number>(),
        }

    const ids = sortedIds.slice(offset, offset + limit)
    if (ids.length === 0) {
      return Response.json(
        {
          docs: [],
          totalDocs,
          limit,
          totalPages,
          page,
          pagingCounter: offset + 1,
          hasPrevPage: page > 1,
          hasNextPage: page < totalPages,
          prevPage: page > 1 ? page - 1 : null,
          nextPage: page < totalPages ? page + 1 : null,
        },
        { status: 200 },
      )
    }

    const docsResult = await req.payload.find({
      collection: 'stores',
      where: { id: { in: ids as any } },
      limit: ids.length,
      pagination: false,
      depth: 1,
      overrideAccess: true,
      req,
    })

    const order = new Map<string, number>()
    ids.forEach((id: any, index: number) => order.set(String(id), index))
    const docs = (docsResult.docs ?? [])
      .slice()
      .sort((left: any, right: any) => {
        return (
          (order.get(String(left.id)) ?? 0) - (order.get(String(right.id)) ?? 0)
        )
      })
    const popularityById = await loadPopularitySnapshotsByStore({ ids, req })
    const docsWithMatch = docs.map((doc: any) => {
      const match_score = matchScoreById.get(String(doc.id))
      const popularity = popularityById.get(String(doc.id)) ?? null
      if (match_score == null && popularity == null) return doc

      return {
        ...doc,
        ...(match_score == null ? {} : { match_score }),
        ...(popularity == null ? {} : { popularity }),
      }
    })

    return Response.json(
      {
        ...docsResult,
        docs: rewritePublicImageUrls(docsWithMatch),
        totalDocs,
        limit,
        totalPages,
        page,
        pagingCounter: offset + 1,
        hasPrevPage: page > 1,
        hasNextPage: page < totalPages,
        prevPage: page > 1 ? page - 1 : null,
        nextPage: page < totalPages ? page + 1 : null,
      },
      { status: 200 },
    )
  },
}

export const publicStoreByIdEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public/:id',
  method: 'get',
  handler: async (req) => {
    const id = req.routeParams?.id
    if (!id) {
      return Response.json({ message: 'Missing id' }, { status: 400 })
    }

    try {
      const storeId = Number(id)
      const doc = await req.payload.findByID({
        collection: 'stores',
        id: storeId,
        depth: 2,
        overrideAccess: true,
        req,
      })
      const popularityById = await loadPopularitySnapshotsByStore({
        ids: [storeId],
        req,
      })
      const popularity = popularityById.get(String(storeId)) ?? null

      return Response.json(
        rewritePublicImageUrls(
          popularity == null ? doc : { ...doc, popularity },
        ),
        { status: 200 },
      )
    } catch (error) {
      return Response.json(
        {
          message: error instanceof Error ? error.message : 'Not found',
        },
        { status: 404 },
      )
    }
  },
}
