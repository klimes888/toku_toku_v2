import type { Field, TaskConfig } from 'payload'

type Id = number | string

type PopularityAnalyticsDoc = {
  id?: Id
  store?: Id | { id?: Id | null } | null
  tenant_id?: string | null
  quantitative_total?: number | null
  qualitative_total?: number | null
  segment_scores?: Record<string, { score?: number | null } | null> | null
  calculated_at?: string | null
}

type RankingSegmentDoc = {
  id?: Id
  name?: string | null
  is_active?: boolean | null
  tenant_id?: string | null
}

type StoreViewDailyStatDoc = {
  store?: Id | { id?: Id | null } | null
  stat_date?: string | null
  view_count?: number | null
  unique_view_count?: number | null
  engagement_count?: number | null
  avg_dwell_seconds?: number | null
}

type StoreRankingDoc = {
  id?: Id
  segment?: Id | { id?: Id | null } | null
  store?: Id | { id?: Id | null } | null
}

type JobReq = {
  payload: {
    create: (args: Record<string, unknown>) => Promise<unknown>
    find: (args: Record<string, unknown>) => Promise<{
      docs?: unknown[]
      hasNextPage?: boolean
      totalDocs?: number
    }>
    logger: {
      info: (args: unknown) => void
      warn: (args: unknown) => void
    }
    update: (args: Record<string, unknown>) => Promise<unknown>
  }
}

type CalculatePopularityRankingsTaskIO = {
  input: {
    aiWeight?: number
    lookbackDays?: number
  }
  output: {
    aiWeight: number
    lookbackDays: number
    segmentsProcessed: number
    rankingsUpserted: number
    summary: string
  }
}

// AI 점수 대비 유저 행동 점수의 반영 비중
// 초기에는 유저 데이터가 거의 없으므로 AI 점수에 크게 의존
const DEFAULT_AI_WEIGHT = 0.9
const DEFAULT_LOOKBACK_DAYS = 30
const PAGE_SIZE = 200

const inputSchema: Field[] = [
  {
    name: 'aiWeight',
    type: 'number',
    required: false,
    admin: {
      description:
        'AI 점수 가중치 (0.0 ~ 1.0). 나머지 (1 - aiWeight)가 유저 행동 점수 비중. 기본값: 0.9',
    },
  },
  {
    name: 'lookbackDays',
    type: 'number',
    required: false,
    admin: {
      description: '유저 행동 점수 산출에 참고할 최근 일수. 기본값: 30',
    },
  },
]

const outputSchema: Field[] = [
  { name: 'aiWeight', type: 'number', required: true },
  { name: 'lookbackDays', type: 'number', required: true },
  { name: 'segmentsProcessed', type: 'number', required: true },
  { name: 'rankingsUpserted', type: 'number', required: true },
  { name: 'summary', type: 'text', required: true },
]

function normalizeId(value: unknown): Id | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    (typeof (value as Record<string, unknown>).id === 'string' ||
      typeof (value as Record<string, unknown>).id === 'number')
  ) {
    return (value as Record<string, unknown>).id as Id
  }
  return null
}

function readNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function readText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function getWindowStartDate(lookbackDays: number): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() - lookbackDays)
  return date.toISOString().slice(0, 10)
}

// 유저 행동 데이터에서 0~100 점수 계산
// StoreViewTotals.computePopularityScore와 유사하지만 기간 한정 버전
function computeUserSignalScore(args: {
  uniqueViewCount: number
  engagementCount: number
  viewCount: number
  avgDwellSeconds: number
}): number {
  if (args.viewCount === 0) return 0
  const engagementRate = args.engagementCount / args.viewCount
  const dwellComponent = Math.min(args.avgDwellSeconds, 300) * 0.08
  const rawScore =
    args.uniqueViewCount * 1.0 +
    args.engagementCount * 0.35 +
    engagementRate * 25 +
    dwellComponent

  // 100점 기준으로 정규화 (임시 상한: 500점을 100으로)
  return clamp(Number((rawScore / 5).toFixed(2)), 0, 100)
}

async function loadAllAnalytics(req: JobReq): Promise<PopularityAnalyticsDoc[]> {
  const docs: PopularityAnalyticsDoc[] = []
  let page = 1

  while (true) {
    const result = await req.payload.find({
      collection: 'popularity_analytics',
      depth: 0,
      limit: PAGE_SIZE,
      overrideAccess: true,
      page,
      pagination: true,
      sort: '-calculated_at',
    })

    docs.push(...((result.docs ?? []) as PopularityAnalyticsDoc[]))
    if (!result.hasNextPage) break
    page += 1
  }

  return docs
}

async function loadActiveSegments(req: JobReq): Promise<RankingSegmentDoc[]> {
  const result = await req.payload.find({
    collection: 'ranking_segments',
    depth: 0,
    limit: 100,
    overrideAccess: true,
    pagination: false,
    where: {
      is_active: { equals: true },
    },
  })
  return (result.docs ?? []) as RankingSegmentDoc[]
}

async function loadRecentDailyStats(
  req: JobReq,
  windowStartDate: string,
): Promise<StoreViewDailyStatDoc[]> {
  const docs: StoreViewDailyStatDoc[] = []
  let page = 1

  while (true) {
    const result = await req.payload.find({
      collection: 'store_view_daily_stats',
      depth: 0,
      limit: PAGE_SIZE,
      overrideAccess: true,
      page,
      pagination: true,
      sort: 'store',
      where: {
        stat_date: {
          greater_than_equal: new Date(`${windowStartDate}T00:00:00.000Z`).toISOString(),
        },
      },
    })

    docs.push(...((result.docs ?? []) as StoreViewDailyStatDoc[]))
    if (!result.hasNextPage) break
    page += 1
  }

  return docs
}

async function loadExistingRankings(
  req: JobReq,
  segmentId: Id,
): Promise<StoreRankingDoc[]> {
  const docs: StoreRankingDoc[] = []
  let page = 1

  while (true) {
    const result = await req.payload.find({
      collection: 'store_rankings',
      depth: 0,
      limit: PAGE_SIZE,
      overrideAccess: true,
      page,
      pagination: true,
      where: {
        segment: { equals: segmentId },
      },
    })

    docs.push(...((result.docs ?? []) as StoreRankingDoc[]))
    if (!result.hasNextPage) break
    page += 1
  }

  return docs
}

// store별 최신 analytics만 남기기 (calculated_at 기준 최신 1건)
function deduplicateAnalyticsByStore(
  docs: PopularityAnalyticsDoc[],
): Map<string, PopularityAnalyticsDoc> {
  const map = new Map<string, PopularityAnalyticsDoc>()
  for (const doc of docs) {
    const storeId = normalizeId(doc.store)
    if (storeId == null) continue
    const key = String(storeId)
    const existing = map.get(key)
    if (!existing || readText(doc.calculated_at) > readText(existing.calculated_at)) {
      map.set(key, doc)
    }
  }
  return map
}

// store별 최근 N일 유저 행동 집계
function aggregateUserSignalsByStore(
  dailyStats: StoreViewDailyStatDoc[],
): Map<string, { uniqueViewCount: number; engagementCount: number; viewCount: number; avgDwellSeconds: number }> {
  const map = new Map<string, {
    uniqueViewCount: number
    engagementCount: number
    viewCount: number
    dwellWeightedSum: number
  }>()

  for (const stat of dailyStats) {
    const storeId = normalizeId(stat.store)
    if (storeId == null) continue
    const key = String(storeId)

    const viewCount = readNumber(stat.view_count)
    const uniqueViewCount = readNumber(stat.unique_view_count)
    const engagementCount = readNumber(stat.engagement_count)
    const avgDwell = readNumber(stat.avg_dwell_seconds)

    const existing = map.get(key) ?? {
      uniqueViewCount: 0,
      engagementCount: 0,
      viewCount: 0,
      dwellWeightedSum: 0,
    }

    map.set(key, {
      uniqueViewCount: existing.uniqueViewCount + uniqueViewCount,
      engagementCount: existing.engagementCount + engagementCount,
      viewCount: existing.viewCount + viewCount,
      dwellWeightedSum: existing.dwellWeightedSum + avgDwell * viewCount,
    })
  }

  const result = new Map<string, {
    uniqueViewCount: number
    engagementCount: number
    viewCount: number
    avgDwellSeconds: number
  }>()

  for (const [key, agg] of map.entries()) {
    result.set(key, {
      uniqueViewCount: agg.uniqueViewCount,
      engagementCount: agg.engagementCount,
      viewCount: agg.viewCount,
      avgDwellSeconds: agg.viewCount > 0 ? agg.dwellWeightedSum / agg.viewCount : 0,
    })
  }

  return result
}

export const calculatePopularityRankingsTask: TaskConfig<CalculatePopularityRankingsTaskIO> = {
  slug: 'calculatePopularityRankings',
  label: 'Calculate Popularity Rankings',
  schedule: [
    {
      cron: '0 3 * * 1', // 매주 월요일 오전 3시
      queue: 'popularity-rankings',
    },
  ],
  inputSchema,
  outputSchema,
  handler: async ({ input, req }) => {
    const request = req as unknown as JobReq

    const aiWeight = clamp(
      typeof input?.aiWeight === 'number' ? input.aiWeight : DEFAULT_AI_WEIGHT,
      0,
      1,
    )
    const userWeight = Number((1 - aiWeight).toFixed(4))
    const lookbackDays =
      typeof input?.lookbackDays === 'number' && input.lookbackDays > 0
        ? input.lookbackDays
        : DEFAULT_LOOKBACK_DAYS

    const windowStartDate = getWindowStartDate(lookbackDays)

    request.payload.logger.info({
      msg: '[calculatePopularityRankings] started',
      aiWeight,
      userWeight,
      lookbackDays,
      windowStartDate,
    })

    // 1. 데이터 로드
    const [allAnalytics, activeSegments, recentDailyStats] = await Promise.all([
      loadAllAnalytics(request),
      loadActiveSegments(request),
      loadRecentDailyStats(request, windowStartDate),
    ])

    request.payload.logger.info({
      msg: '[calculatePopularityRankings] data loaded',
      analyticsCount: allAnalytics.length,
      segmentsCount: activeSegments.length,
      dailyStatsCount: recentDailyStats.length,
    })

    // 2. store별 최신 analytics, 유저 신호 집계
    const analyticsByStore = deduplicateAnalyticsByStore(allAnalytics)
    const userSignalsByStore = aggregateUserSignalsByStore(recentDailyStats)

    let segmentsProcessed = 0
    let rankingsUpserted = 0

    // 3. 세그먼트별 순위 계산 및 저장
    for (const segment of activeSegments) {
      const segmentId = normalizeId(segment.id)
      const segmentName = readText(segment.name)
      if (segmentId == null || !segmentName) continue

      // 세그먼트별 점수 계산
      // AI가 상위 10개 segment만 segment_scores에 저장하므로,
      // 해당 segment 키가 존재하는 store만 랭킹 대상으로 포함
      const scored: Array<{ storeId: string; tenantId: string; score: number; aiScore: number; userScore: number }> = []

      for (const [storeKey, analytics] of analyticsByStore.entries()) {
        const segmentScores = analytics.segment_scores
        const segmentEntry = segmentScores?.[segmentName]

        // 해당 segment가 이 store의 AI 출력에 없으면 스킵
        if (segmentEntry == null) continue

        const aiScore = readNumber(segmentEntry.score ?? null)
        const userSignals = userSignalsByStore.get(storeKey)
        const userScore = userSignals ? computeUserSignalScore(userSignals) : 0

        const finalScore = Number(
          (aiScore * aiWeight + userScore * userWeight).toFixed(2),
        )

        scored.push({
          storeId: storeKey,
          tenantId: readText(analytics.tenant_id),
          score: finalScore,
          aiScore,
          userScore,
        })
      }

      // 점수 내림차순 정렬
      scored.sort((a, b) => b.score - a.score)

      // 기존 ranking Map 구성 (upsert용)
      const existingRankings = await loadExistingRankings(request, segmentId)
      const existingByStore = new Map<string, Id>()
      for (const doc of existingRankings) {
        const storeId = normalizeId(doc.store)
        if (storeId == null) continue
        existingByStore.set(String(storeId), doc.id!)
      }

      // upsert
      for (const [rank, item] of scored.entries()) {
        const storeId = Number(item.storeId)
        if (!Number.isFinite(storeId)) continue

        const data = {
          segment: segmentId,
          store: storeId,
          tenant_id: item.tenantId,
          rank: rank + 1,
          score: item.score,
          calculated_at: new Date().toISOString(),
          meta: {
            ai_score: item.aiScore,
            user_score: item.userScore,
            ai_weight: aiWeight,
            user_weight: userWeight,
            lookback_days: lookbackDays,
            window_start: windowStartDate,
          },
        }

        const existingId = existingByStore.get(item.storeId)
        if (existingId != null) {
          await request.payload.update({
            collection: 'store_rankings',
            id: existingId,
            depth: 0,
            overrideAccess: true,
            data,
          })
        } else {
          await request.payload.create({
            collection: 'store_rankings',
            depth: 0,
            overrideAccess: true,
            data,
          })
        }

        rankingsUpserted += 1
      }

      segmentsProcessed += 1
    }

    const summary = `Processed ${segmentsProcessed} segments, upserted ${rankingsUpserted} rankings. AI weight: ${aiWeight}, user weight: ${userWeight}, lookback: ${lookbackDays} days.`

    request.payload.logger.info({
      msg: '[calculatePopularityRankings] finished',
      segmentsProcessed,
      rankingsUpserted,
      aiWeight,
      userWeight,
      lookbackDays,
    })

    return {
      output: {
        aiWeight,
        lookbackDays,
        segmentsProcessed,
        rankingsUpserted,
        summary,
      },
      state: 'succeeded',
    }
  },
}
