import type { Field, TaskConfig } from 'payload'
import type { StoreViewDailyStat, StoreViewEvent } from '@/payload-types'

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
      const statDateIso = new Date(`${statDate}T00:00:00.000Z`).toISOString()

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
          is_reflected_in_totals: false,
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
          continue
        }

        await request.payload.create({
          collection: 'store_view_daily_stats',
          depth: 0,
          overrideAccess: true,
          data: payload,
        })
        created += 1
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
      }

      const summary = `Aggregated ${byStore.size} stores from ${events.length} store_view_events for ${statDate}. Created ${created}, updated ${updated}, deleted ${deleted}.`

      request.payload.logger.info({
        msg: '[aggregateStoreViewDailyStats] finished',
        statDate,
        scannedEventCount: events.length,
        aggregatedStoreCount: byStore.size,
        created,
        updated,
        deleted,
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
          summary,
        },
        state: 'succeeded',
      }
    },
  }
