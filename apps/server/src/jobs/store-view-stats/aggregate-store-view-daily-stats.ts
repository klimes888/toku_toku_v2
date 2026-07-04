import type { Field, TaskConfig } from 'payload'
import type {
  StoreViewDailyStat,
  StoreViewEvent,
  StoreViewTotal,
} from '@/payload-types'

type Id = number | string

type VisibilityState = 'visible' | 'hidden' | 'blurred'
type UniqueKeyStrategy =
  | 'profile_or_session'
  | 'session_only'
  | 'profile_only'
  | 'visit_id'
type StatBucketBasis = 'visit_started_at' | 'last_active_at'

type StoreViewDailyStatDoc = {
  id?: Id
  avg_dwell_seconds?: number | null
  engagement_count?: number | null
  last_viewed_at?: string | null
  store?: Id | { id?: Id | null } | null
  stat_date?: string | null
  unique_view_count?: number | null
  view_count?: number | null
}

type StoreViewTotalDoc = {
  id?: Id
  store?: Id | { id?: Id | null } | null
}

type JobReq = {
  payload: {
    create: (args: Record<string, unknown>) => Promise<unknown>
    delete: (args: Record<string, unknown>) => Promise<unknown>
    find: (args: Record<string, unknown>) => Promise<{
      docs?: unknown[]
      hasNextPage?: boolean
    }>
    logger: {
      info: (args: unknown) => void
    }
    update: (args: Record<string, unknown>) => Promise<unknown>
  }
}

type AggregateStoreViewDailyStatsTaskIO = {
  input: {
    statDate?: string
    bucketBasis?: StatBucketBasis
    timezone?: string
    uniqueKeyStrategy?: UniqueKeyStrategy
  }
  output: {
    statDate: string
    bucketBasis: StatBucketBasis
    timezone: string
    uniqueKeyStrategy: UniqueKeyStrategy
    scannedEventCount: number
    aggregatedStoreCount: number
    created: number
    updated: number
    deleted: number
    totalsCreated: number
    totalsUpdated: number
    totalsDeleted: number
    summary: string
  }
}

type DailyAggregate = {
  callTapCount: number
  detailOpenCount: number
  dwellTotalSeconds: number
  engagementCount: number
  externalLinkOpenCount: number
  lastViewedAt: string | null
  mapContentOpenCount: number
  mapOpenCount: number
  maxDwellSeconds: number
  menuDetailViewCount: number
  menuLikeCount: number
  menuOpenCount: number
  photoContentOpenCount: number
  photoOpenCount: number
  reviewContentOpenCount: number
  reviewLikeCount: number
  reviewOpenCount: number
  reviewWriteOpenCount: number
  uniqueViewKeys: Set<string>
  viewCount: number
}

const DEFAULT_TIMEZONE = 'Asia/Tokyo'
const DEFAULT_BUCKET_BASIS: StatBucketBasis = 'last_active_at'
const DEFAULT_UNIQUE_KEY_STRATEGY: UniqueKeyStrategy = 'profile_or_session'
const EVENT_PAGE_SIZE = 200

const inputSchema: Field[] = [
  {
    name: 'statDate',
    type: 'text',
    required: false,
    admin: {
      description: '집계 대상 일자. YYYY-MM-DD 형식. 비우면 타임존 기준 어제를 집계',
    },
  },
  {
    name: 'bucketBasis',
    type: 'select',
    required: false,
    defaultValue: DEFAULT_BUCKET_BASIS,
    options: [
      { label: 'last_active_at', value: 'last_active_at' },
      { label: 'visit_started_at', value: 'visit_started_at' },
    ],
  },
  {
    name: 'timezone',
    type: 'text',
    required: false,
    defaultValue: DEFAULT_TIMEZONE,
  },
  {
    name: 'uniqueKeyStrategy',
    type: 'select',
    required: false,
    defaultValue: DEFAULT_UNIQUE_KEY_STRATEGY,
    options: [
      { label: 'profile_or_session', value: 'profile_or_session' },
      { label: 'session_only', value: 'session_only' },
      { label: 'profile_only', value: 'profile_only' },
      { label: 'visit_id', value: 'visit_id' },
    ],
  },
]

const outputSchema: Field[] = [
  { name: 'statDate', type: 'text', required: true },
  { name: 'bucketBasis', type: 'text', required: true },
  { name: 'timezone', type: 'text', required: true },
  { name: 'uniqueKeyStrategy', type: 'text', required: true },
  { name: 'scannedEventCount', type: 'number', required: true },
  { name: 'aggregatedStoreCount', type: 'number', required: true },
  { name: 'created', type: 'number', required: true },
  { name: 'updated', type: 'number', required: true },
  { name: 'deleted', type: 'number', required: true },
  { name: 'totalsCreated', type: 'number', required: true },
  { name: 'totalsUpdated', type: 'number', required: true },
  { name: 'totalsDeleted', type: 'number', required: true },
  { name: 'summary', type: 'text', required: true },
]

function isValidStatDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
}

function countEntries(value: unknown) {
  return Array.isArray(value) ? value.length : 0
}

function normalizeId(value: unknown): Id | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    (typeof value.id === 'string' || typeof value.id === 'number')
  ) {
    return value.id
  }

  return null
}

function readObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function readText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function readNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function createDateFormatter(timezone: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
}

function getPreviousDateKey(timezone: string) {
  const now = new Date()
  const formatter = createDateFormatter(timezone)
  const todayKey = formatter.format(now)
  const todayUtc = new Date(`${todayKey}T00:00:00.000Z`)
  todayUtc.setUTCDate(todayUtc.getUTCDate() - 1)
  return todayUtc.toISOString().slice(0, 10)
}

function addDays(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function roundToTwo(value: number) {
  return Number(value.toFixed(2))
}

function roundToFour(value: number) {
  return Number(value.toFixed(4))
}

function createEmptyAggregate(): DailyAggregate {
  return {
    callTapCount: 0,
    detailOpenCount: 0,
    dwellTotalSeconds: 0,
    engagementCount: 0,
    externalLinkOpenCount: 0,
    lastViewedAt: null,
    mapContentOpenCount: 0,
    mapOpenCount: 0,
    maxDwellSeconds: 0,
    menuDetailViewCount: 0,
    menuLikeCount: 0,
    menuOpenCount: 0,
    photoContentOpenCount: 0,
    photoOpenCount: 0,
    reviewContentOpenCount: 0,
    reviewLikeCount: 0,
    reviewOpenCount: 0,
    reviewWriteOpenCount: 0,
    uniqueViewKeys: new Set<string>(),
    viewCount: 0,
  }
}

function computePopularityScore(args: {
  recent30dUniqueViewCount: number
  recent7dAvgDwellSeconds: number
  recent7dEngagementCount: number
  recent7dEngagementRate: number
  recent7dUniqueViewCount: number
}) {
  const dwellComponent = Math.min(args.recent7dAvgDwellSeconds, 300) * 0.08
  return roundToTwo(
    args.recent7dUniqueViewCount * 1 +
      args.recent30dUniqueViewCount * 0.15 +
      args.recent7dEngagementCount * 0.35 +
      args.recent7dEngagementRate * 25 +
      dwellComponent,
  )
}

function resolveUniqueViewKey(
  event: StoreViewEvent,
  strategy: UniqueKeyStrategy,
): string | null {
  const profileId = normalizeId(event.profile)
  const sessionId = readText(event.session_id)
  const visitId = readText(event.visit_id)

  if (strategy === 'profile_or_session') {
    if (profileId != null) return `profile:${String(profileId)}`
    if (sessionId) return `session:${sessionId}`
    if (visitId) return `visit:${visitId}`
    return null
  }

  if (strategy === 'session_only') {
    return sessionId ? `session:${sessionId}` : visitId ? `visit:${visitId}` : null
  }

  if (strategy === 'profile_only') {
    return profileId != null ? `profile:${String(profileId)}` : null
  }

  return visitId ? `visit:${visitId}` : null
}

function updateAggregateFromEvent(args: {
  aggregate: DailyAggregate
  event: StoreViewEvent
  uniqueKeyStrategy: UniqueKeyStrategy
}) {
  const { aggregate, event, uniqueKeyStrategy } = args
  const tabInteractions = readObject(event.tab_interactions)
  const contentInteractions = readObject(event.content_interactions)
  const dwellSeconds = Math.max(0, readNumber(event.dwell_seconds))

  const detailOpenCount = countEntries(tabInteractions.details)
  const menuOpenCount = countEntries(tabInteractions.menu)
  const reviewOpenCount = countEntries(tabInteractions.review)
  const photoOpenCount = countEntries(tabInteractions.photo)
  const mapOpenCount = countEntries(tabInteractions.map)
  const callTapCount = countEntries(contentInteractions.call_tap)
  const externalLinkOpenCount = countEntries(contentInteractions.external_link_open)
  const reviewWriteOpenCount = countEntries(contentInteractions.review_write_open)
  const reviewContentOpenCount = countEntries(contentInteractions.review_open)
  const reviewLikeCount = countEntries(contentInteractions.review_like)
  const menuDetailViewCount = countEntries(contentInteractions.menu_detail_view)
  const menuLikeCount = countEntries(contentInteractions.menu_like)
  const photoContentOpenCount = countEntries(contentInteractions.photo_open)
  const mapContentOpenCount = countEntries(contentInteractions.map_open)

  aggregate.viewCount += 1
  aggregate.dwellTotalSeconds += dwellSeconds
  aggregate.maxDwellSeconds = Math.max(aggregate.maxDwellSeconds, dwellSeconds)
  aggregate.detailOpenCount += detailOpenCount
  aggregate.menuOpenCount += menuOpenCount
  aggregate.reviewOpenCount += reviewOpenCount
  aggregate.photoOpenCount += photoOpenCount
  aggregate.mapOpenCount += mapOpenCount
  aggregate.callTapCount += callTapCount
  aggregate.externalLinkOpenCount += externalLinkOpenCount
  aggregate.reviewWriteOpenCount += reviewWriteOpenCount
  aggregate.reviewContentOpenCount += reviewContentOpenCount
  aggregate.reviewLikeCount += reviewLikeCount
  aggregate.menuDetailViewCount += menuDetailViewCount
  aggregate.menuLikeCount += menuLikeCount
  aggregate.photoContentOpenCount += photoContentOpenCount
  aggregate.mapContentOpenCount += mapContentOpenCount
  aggregate.engagementCount +=
    detailOpenCount +
    menuOpenCount +
    reviewOpenCount +
    photoOpenCount +
    mapOpenCount +
    callTapCount +
    externalLinkOpenCount +
    reviewWriteOpenCount +
    reviewContentOpenCount +
    reviewLikeCount +
    menuDetailViewCount +
    menuLikeCount +
    photoContentOpenCount +
    mapContentOpenCount

  const lastViewedAt = readText(event.last_active_at)
  if (!aggregate.lastViewedAt || (lastViewedAt && lastViewedAt > aggregate.lastViewedAt)) {
    aggregate.lastViewedAt = lastViewedAt || aggregate.lastViewedAt
  }

  const uniqueKey = resolveUniqueViewKey(event, uniqueKeyStrategy)
  if (uniqueKey) {
  aggregate.uniqueViewKeys.add(uniqueKey)
  }
}

async function loadTargetEvents(args: {
  bucketBasis: StatBucketBasis
  req: JobReq
  statDate: string
  timezone: string
}): Promise<StoreViewEvent[]> {
  const formatter = createDateFormatter(args.timezone)
  const events: StoreViewEvent[] = []
  let page = 1

  while (true) {
    const result = await args.req.payload.find({
      collection: 'store_view_events',
      depth: 0,
      limit: EVENT_PAGE_SIZE,
      overrideAccess: true,
      page,
      pagination: true,
      sort: 'id',
    })

    const docs = (result.docs ?? []) as StoreViewEvent[]

    for (const event of docs) {
      const basisValue =
        args.bucketBasis === 'visit_started_at'
          ? readText(event.visit_started_at)
          : readText(event.last_active_at)

      if (!basisValue) continue
      const date = new Date(basisValue)
      if (Number.isNaN(date.getTime())) continue
      if (formatter.format(date) !== args.statDate) continue
      events.push(event)
    }

    if (!result.hasNextPage) break
    page += 1
  }

  return events
}

async function loadStoreDailyStats(args: {
  req: JobReq
  storeId: number
}): Promise<StoreViewDailyStatDoc[]> {
  const docs: StoreViewDailyStatDoc[] = []
  let page = 1

  while (true) {
    const result = await args.req.payload.find({
      collection: 'store_view_daily_stats',
      depth: 0,
      limit: EVENT_PAGE_SIZE,
      overrideAccess: true,
      page,
      pagination: true,
      sort: 'stat_date',
      where: {
        store: {
          equals: args.storeId,
        },
      },
    })

    docs.push(...((result.docs ?? []) as StoreViewDailyStatDoc[]))

    if (!result.hasNextPage) break
    page += 1
  }

  return docs
}

async function loadExistingStoreViewTotal(args: {
  req: JobReq
  storeId: number
}): Promise<StoreViewTotalDoc | null> {
  const result = await args.req.payload.find({
    collection: 'store_view_totals',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      store: {
        equals: args.storeId,
      },
    },
  })

  return ((result.docs ?? [])[0] as StoreViewTotalDoc | undefined) ?? null
}

async function syncStoreViewTotal(args: {
  asOfDate: string
  req: JobReq
  storeId: number
}): Promise<'created' | 'updated' | 'deleted' | 'unchanged'> {
  const dailyStats = await loadStoreDailyStats({
    req: args.req,
    storeId: args.storeId,
  })
  const existingTotal = await loadExistingStoreViewTotal({
    req: args.req,
    storeId: args.storeId,
  })

  const eligibleStats = dailyStats.filter((stat) => {
    const statDate = readText(stat.stat_date).slice(0, 10)
    return Boolean(statDate) && statDate <= args.asOfDate
  })

  if (eligibleStats.length === 0) {
    if (existingTotal?.id == null) return 'unchanged'

    await args.req.payload.delete({
      collection: 'store_view_totals',
      id: existingTotal.id,
      depth: 0,
      overrideAccess: true,
    })
    return 'deleted'
  }

  const window7Start = addDays(args.asOfDate, -6)
  const window30Start = addDays(args.asOfDate, -29)

  let totalViewCount = 0
  let totalUniqueViewCount = 0
  let totalEngagementCount = 0
  let totalDwellWeightedSum = 0
  let recent7dViewCount = 0
  let recent7dUniqueViewCount = 0
  let recent7dEngagementCount = 0
  let recent7dDwellWeightedSum = 0
  let recent30dViewCount = 0
  let recent30dUniqueViewCount = 0
  let recent30dEngagementCount = 0
  let recent30dDwellWeightedSum = 0
  let lastViewedAt: string | null = null

  for (const stat of eligibleStats) {
    const statDate = readText(stat.stat_date).slice(0, 10)
    const viewCount = Math.max(0, readNumber(stat.view_count))
    const uniqueViewCount = Math.max(0, readNumber(stat.unique_view_count))
    const engagementCount = Math.max(0, readNumber(stat.engagement_count))
    const avgDwellSeconds = Math.max(0, readNumber(stat.avg_dwell_seconds))
    const dwellWeighted = avgDwellSeconds * viewCount
    const statLastViewedAt = readText(stat.last_viewed_at)

    totalViewCount += viewCount
    totalUniqueViewCount += uniqueViewCount
    totalEngagementCount += engagementCount
    totalDwellWeightedSum += dwellWeighted

    if (!lastViewedAt || (statLastViewedAt && statLastViewedAt > lastViewedAt)) {
      lastViewedAt = statLastViewedAt || lastViewedAt
    }

    if (statDate >= window7Start) {
      recent7dViewCount += viewCount
      recent7dUniqueViewCount += uniqueViewCount
      recent7dEngagementCount += engagementCount
      recent7dDwellWeightedSum += dwellWeighted
    }

    if (statDate >= window30Start) {
      recent30dViewCount += viewCount
      recent30dUniqueViewCount += uniqueViewCount
      recent30dEngagementCount += engagementCount
      recent30dDwellWeightedSum += dwellWeighted
    }
  }

  const totalAvgDwellSeconds =
    totalViewCount > 0 ? roundToTwo(totalDwellWeightedSum / totalViewCount) : 0
  const recent7dAvgDwellSeconds =
    recent7dViewCount > 0
      ? roundToTwo(recent7dDwellWeightedSum / recent7dViewCount)
      : 0
  const recent30dAvgDwellSeconds =
    recent30dViewCount > 0
      ? roundToTwo(recent30dDwellWeightedSum / recent30dViewCount)
      : 0
  const recent7dEngagementRate =
    recent7dViewCount > 0
      ? roundToFour(recent7dEngagementCount / recent7dViewCount)
      : 0
  const recent30dEngagementRate =
    recent30dViewCount > 0
      ? roundToFour(recent30dEngagementCount / recent30dViewCount)
      : 0

  const payload: Partial<StoreViewTotal> = {
    store: args.storeId,
    last_aggregated_date: new Date(`${args.asOfDate}T00:00:00.000Z`).toISOString(),
    total_view_count: totalViewCount,
    total_unique_view_count: totalUniqueViewCount,
    total_engagement_count: totalEngagementCount,
    total_avg_dwell_seconds: totalAvgDwellSeconds,
    recent_7d_view_count: recent7dViewCount,
    recent_7d_unique_view_count: recent7dUniqueViewCount,
    recent_30d_view_count: recent30dViewCount,
    recent_30d_unique_view_count: recent30dUniqueViewCount,
    recent_7d_engagement_count: recent7dEngagementCount,
    recent_30d_engagement_count: recent30dEngagementCount,
    recent_7d_avg_dwell_seconds: recent7dAvgDwellSeconds,
    recent_30d_avg_dwell_seconds: recent30dAvgDwellSeconds,
    recent_7d_engagement_rate: recent7dEngagementRate,
    recent_30d_engagement_rate: recent30dEngagementRate,
    popularity_score: computePopularityScore({
      recent30dUniqueViewCount,
      recent7dAvgDwellSeconds,
      recent7dEngagementCount,
      recent7dEngagementRate,
      recent7dUniqueViewCount,
    }),
    last_viewed_at: lastViewedAt || undefined,
    metadata: {
      as_of_date: args.asOfDate,
      source: 'aggregateStoreViewDailyStats',
      recent_7d_window_start: window7Start,
      recent_30d_window_start: window30Start,
    },
  }

  if (existingTotal?.id != null) {
    await args.req.payload.update({
      collection: 'store_view_totals',
      id: existingTotal.id,
      depth: 0,
      overrideAccess: true,
      data: payload,
    })
    return 'updated'
  }

  await args.req.payload.create({
    collection: 'store_view_totals',
    depth: 0,
    overrideAccess: true,
    data: payload,
  })
  return 'created'
}

export const aggregateStoreViewDailyStatsTask: TaskConfig<AggregateStoreViewDailyStatsTaskIO> =
  {
    slug: 'aggregateStoreViewDailyStats',
    label: 'Aggregate Store View Daily Stats',
    schedule: [
      {
        cron: '10 0 * * *',
        queue: 'store-view-stats',
      },
    ],
    inputSchema,
    outputSchema,
    handler: async ({
      input,
      req,
    }) => {
      const request = req as unknown as JobReq
      const timezone = readText(input?.timezone) || DEFAULT_TIMEZONE
      const bucketBasis: StatBucketBasis =
        input?.bucketBasis === 'visit_started_at'
          ? 'visit_started_at'
          : DEFAULT_BUCKET_BASIS
      const uniqueKeyStrategy: UniqueKeyStrategy =
        input?.uniqueKeyStrategy === 'session_only' ||
        input?.uniqueKeyStrategy === 'profile_only' ||
        input?.uniqueKeyStrategy === 'visit_id'
          ? input.uniqueKeyStrategy
          : DEFAULT_UNIQUE_KEY_STRATEGY
      const statDate =
        readText(input?.statDate) || getPreviousDateKey(timezone)

      if (!isValidStatDate(statDate)) {
        throw new Error(`Invalid statDate: ${statDate}`)
      }

      request.payload.logger.info({
        msg: '[aggregateStoreViewDailyStats] started',
        statDate,
        bucketBasis,
        timezone,
        uniqueKeyStrategy,
      })

      const events = await loadTargetEvents({
        bucketBasis,
        req: request,
        statDate,
        timezone,
      })

      const byStore = new Map<string, DailyAggregate>()
      for (const event of events) {
        const storeId = normalizeId(event.store)
        if (storeId == null) continue
        const key = String(storeId)
        const aggregate = byStore.get(key) ?? createEmptyAggregate()
        updateAggregateFromEvent({
          aggregate,
          event,
          uniqueKeyStrategy,
        })
        byStore.set(key, aggregate)
      }

      const existingStatsResult = await request.payload.find({
        collection: 'store_view_daily_stats',
        depth: 0,
        limit: Math.max(byStore.size, 1),
        overrideAccess: true,
        pagination: false,
        where: {
          stat_date: {
            equals: new Date(`${statDate}T00:00:00.000Z`).toISOString(),
          },
        },
      })

      const existingStats = (existingStatsResult.docs ?? []) as StoreViewDailyStatDoc[]
      const existingByStoreId = new Map<string, StoreViewDailyStatDoc>()
      for (const doc of existingStats) {
        const storeId = normalizeId(doc.store)
        if (storeId == null) continue
        existingByStoreId.set(String(storeId), doc)
      }

      let created = 0
      let updated = 0
      let deleted = 0
      let totalsCreated = 0
      let totalsUpdated = 0
      let totalsDeleted = 0
      const statDateIso = new Date(`${statDate}T00:00:00.000Z`).toISOString()
      const affectedStoreIds = new Set<number>()

      for (const [storeId, aggregate] of byStore.entries()) {
        const numericStoreId = Number(storeId)
        if (!Number.isFinite(numericStoreId)) continue

        const payload: Partial<StoreViewDailyStat> = {
          store: numericStoreId,
          stat_date: statDateIso,
          view_count: aggregate.viewCount,
          unique_view_count: aggregate.uniqueViewKeys.size,
          engagement_count: aggregate.engagementCount,
          call_tap_count: aggregate.callTapCount,
          external_link_open_count: aggregate.externalLinkOpenCount,
          review_write_open_count: aggregate.reviewWriteOpenCount,
          detail_open_count: aggregate.detailOpenCount,
          menu_open_count: aggregate.menuOpenCount,
          review_open_count: aggregate.reviewOpenCount,
          photo_open_count: aggregate.photoOpenCount,
          map_open_count: aggregate.mapOpenCount,
          review_content_open_count: aggregate.reviewContentOpenCount,
          review_like_count: aggregate.reviewLikeCount,
          menu_detail_view_count: aggregate.menuDetailViewCount,
          menu_like_count: aggregate.menuLikeCount,
          photo_content_open_count: aggregate.photoContentOpenCount,
          map_content_open_count: aggregate.mapContentOpenCount,
          avg_dwell_seconds:
            aggregate.viewCount > 0
              ? Number(
                  (aggregate.dwellTotalSeconds / aggregate.viewCount).toFixed(2),
                )
              : 0,
          max_dwell_seconds: aggregate.maxDwellSeconds,
          last_viewed_at: aggregate.lastViewedAt || undefined,
          unique_key_strategy: uniqueKeyStrategy,
          stat_bucket_timezone: timezone,
          stat_bucket_basis: bucketBasis,
          metadata: {
            bucket_basis: bucketBasis,
            scanned_event_count: aggregate.viewCount,
            unique_key_strategy: uniqueKeyStrategy,
          },
          is_reflected_in_totals: true,
        }

        const existing = existingByStoreId.get(storeId)
        if (existing?.id != null) {
          await request.payload.update({
            collection: 'store_view_daily_stats',
            id: existing.id,
            depth: 0,
            overrideAccess: true,
            data: payload,
          })
          updated += 1
          affectedStoreIds.add(numericStoreId)
          continue
        }

        await request.payload.create({
          collection: 'store_view_daily_stats',
          depth: 0,
          overrideAccess: true,
          data: payload,
        })
        created += 1
        affectedStoreIds.add(numericStoreId)
      }

      for (const existing of existingStats) {
        const storeId = normalizeId(existing.store)
        if (storeId == null) continue
        if (byStore.has(String(storeId))) continue
        if (existing.id == null) continue

        await request.payload.delete({
          collection: 'store_view_daily_stats',
          id: existing.id,
          depth: 0,
          overrideAccess: true,
        })
        deleted += 1
        const numericStoreId = Number(storeId)
        if (Number.isFinite(numericStoreId)) {
          affectedStoreIds.add(numericStoreId)
        }
      }

      for (const storeId of affectedStoreIds) {
        const result = await syncStoreViewTotal({
          asOfDate: statDate,
          req: request,
          storeId,
        })

        if (result === 'created') totalsCreated += 1
        if (result === 'updated') totalsUpdated += 1
        if (result === 'deleted') totalsDeleted += 1
      }

      const summary = `Aggregated ${byStore.size} stores from ${events.length} store_view_events for ${statDate}. Daily stats created ${created}, updated ${updated}, deleted ${deleted}. Totals created ${totalsCreated}, updated ${totalsUpdated}, deleted ${totalsDeleted}.`

      request.payload.logger.info({
        msg: '[aggregateStoreViewDailyStats] finished',
        statDate,
        scannedEventCount: events.length,
        aggregatedStoreCount: byStore.size,
        created,
        updated,
        deleted,
        totalsCreated,
        totalsUpdated,
        totalsDeleted,
      })

      return {
        output: {
          statDate,
          bucketBasis,
          timezone,
          uniqueKeyStrategy,
          scannedEventCount: events.length,
          aggregatedStoreCount: byStore.size,
          created,
          updated,
          deleted,
          totalsCreated,
          totalsUpdated,
          totalsDeleted,
          summary,
        },
        state: 'succeeded',
      }
    },
  }
