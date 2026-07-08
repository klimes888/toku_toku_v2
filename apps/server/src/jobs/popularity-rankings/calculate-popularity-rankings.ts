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
  is_used_calc?: boolean | null
}

type RankingSegmentDoc = {
  id?: Id
  name?: string | null
  is_active?: boolean | null
  tenant_id?: string | null
}

type StoreViewTotalDoc = {
  store?: Id | { id?: Id | null } | null
  recent_30d_view_count?: number | null
  recent_30d_unique_view_count?: number | null
  recent_30d_engagement_count?: number | null
  recent_30d_avg_dwell_seconds?: number | null
  recent_30d_engagement_rate?: number | null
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
    markedAnalytics: number
    summary: string
  }
}

// AI 점수 대비 유저 행동 점수의 반영 비중
// 초기에는 유저 데이터가 거의 없으므로 AI 점수에 크게 의존
const DEFAULT_AI_WEIGHT = 0.9
const DEFAULT_LOOKBACK_DAYS = 30
// 트렌드 계산용 윈도우 (recent vs prev 비교)
const TREND_WINDOW_DAYS = 7
const PAGE_SIZE = 200
// quantitative_total이 이 값 미만이면 데이터 부족 매장으로 판단 — global 세그먼트만 저장
const MIN_QUANTITATIVE_TOTAL_FOR_SEGMENT = 30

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
  { name: 'markedAnalytics', type: 'number', required: true },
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

function computeGlobalAiScore(analytics: PopularityAnalyticsDoc): number {
  const explicitGlobal = readNumber(analytics.segment_scores?.global?.score ?? null)
  if (explicitGlobal > 0) return explicitGlobal

  const quantitativeTotal = readNumber(analytics.quantitative_total)
  const qualitativeTotal = readNumber(analytics.qualitative_total)

  // popularity AI pipeline의 baseScore 계산식과 동일한 fallback
  if (quantitativeTotal > 0 || qualitativeTotal > 0) {
    return Number((quantitativeTotal * 0.5 + qualitativeTotal * 0.5).toFixed(1))
  }

  return 0
}

function getDateBefore(days: number): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() - days)
  return date.toISOString().slice(0, 10)
}

// store_view_totals의 recent_30d 집계 데이터로 0~100 점수 계산
function computeUserSignalScore(doc: StoreViewTotalDoc): number {
  const viewCount = readNumber(doc.recent_30d_view_count)
  if (viewCount === 0) return 0

  const uniqueViewCount = readNumber(doc.recent_30d_unique_view_count)
  const engagementCount = readNumber(doc.recent_30d_engagement_count)
  const avgDwell = readNumber(doc.recent_30d_avg_dwell_seconds)

  const engagementRate = engagementCount / viewCount
  const dwellComponent = Math.min(avgDwell, 300) * 0.08
  const rawScore =
    uniqueViewCount * 1.0 +
    engagementCount * 0.35 +
    engagementRate * 25 +
    dwellComponent

  return clamp(Number((rawScore / 5).toFixed(2)), 0, 100)
}

type TrendResult = {
  // 최근 7일 / 이전 7일 조회수 비율. 1.0 기준, 1.3이면 30% 상승
  ratio: number
  // up / down / stable
  direction: 'up' | 'down' | 'stable'
  // 최근 N일 연속 상승일 수
  consecutiveGrowthDays: number
  // 급등 감지: 최근 7일 avg가 이전 7일 avg의 2배 이상
  spikeDetected: boolean
  recentAvg: number
  prevAvg: number
}

// 최근 14일 daily stats로 트렌드 계산
// recent: 최근 7일, prev: 그 이전 7일
function computeTrend(dailyStats: StoreViewDailyStatDoc[]): TrendResult {
  const recentCutoff = getDateBefore(TREND_WINDOW_DAYS)
  const prevCutoff = getDateBefore(TREND_WINDOW_DAYS * 2)

  const recentStats = dailyStats.filter((s) => {
    const d = readText(s.stat_date).slice(0, 10)
    return d >= recentCutoff
  })
  const prevStats = dailyStats.filter((s) => {
    const d = readText(s.stat_date).slice(0, 10)
    return d >= prevCutoff && d < recentCutoff
  })

  const avg = (stats: StoreViewDailyStatDoc[]) => {
    if (stats.length === 0) return 0
    const total = stats.reduce((sum, s) => sum + readNumber(s.view_count), 0)
    return total / stats.length
  }

  const recentAvg = avg(recentStats)
  const prevAvg = avg(prevStats)

  const ratio = prevAvg > 0 ? Number((recentAvg / prevAvg).toFixed(3)) : recentAvg > 0 ? 1.5 : 1.0
  const direction: TrendResult['direction'] =
    ratio >= 1.15 ? 'up' : ratio <= 0.85 ? 'down' : 'stable'
  const spikeDetected = ratio >= 2.0

  // 연속 상승일: 날짜 오름차순 정렬 후 최근부터 역순으로 확인
  const sorted = [...dailyStats]
    .sort((a, b) => readText(a.stat_date).localeCompare(readText(b.stat_date)))
  let consecutiveGrowthDays = 0
  for (let i = sorted.length - 1; i >= 1; i--) {
    const cur = readNumber(sorted[i]?.view_count)
    const prev = readNumber(sorted[i - 1]?.view_count)
    if (cur > prev) {
      consecutiveGrowthDays++
    } else {
      break
    }
  }

  return { ratio, direction, consecutiveGrowthDays, spikeDetected, recentAvg, prevAvg }
}

// is_used_calc: false인 미반영 레코드만 로드
async function loadUnusedAnalytics(req: JobReq): Promise<PopularityAnalyticsDoc[]> {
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
      where: {
        is_used_calc: { equals: false },
      },
    })

    docs.push(...((result.docs ?? []) as PopularityAnalyticsDoc[]))
    if (!result.hasNextPage) break
    page += 1
  }

  return docs
}

async function markAnalyticsAsUsed(req: JobReq, ids: Id[]): Promise<void> {
  await Promise.all(
    ids.map((id) =>
      req.payload.update({
        collection: 'popularity_analytics',
        id,
        depth: 0,
        overrideAccess: true,
        data: { is_used_calc: true },
      }),
    ),
  )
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

// store_view_totals: store당 1행, recent_30d 집계값 사용
async function loadStoreViewTotals(req: JobReq): Promise<Map<string, StoreViewTotalDoc>> {
  const map = new Map<string, StoreViewTotalDoc>()
  let page = 1

  while (true) {
    const result = await req.payload.find({
      collection: 'store_view_totals',
      depth: 0,
      limit: PAGE_SIZE,
      overrideAccess: true,
      page,
      pagination: true,
    })

    for (const doc of (result.docs ?? []) as StoreViewTotalDoc[]) {
      const storeId = normalizeId(doc.store)
      if (storeId == null) continue
      map.set(String(storeId), doc)
    }

    if (!result.hasNextPage) break
    page += 1
  }

  return map
}

// 트렌드 계산용: 최근 14일 daily stats만 로드 (풀 스캔 방지)
async function loadRecentDailyStatsForTrend(req: JobReq): Promise<Map<string, StoreViewDailyStatDoc[]>> {
  const map = new Map<string, StoreViewDailyStatDoc[]>()
  const windowStart = getDateBefore(TREND_WINDOW_DAYS * 2)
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
          greater_than_equal: new Date(`${windowStart}T00:00:00.000Z`).toISOString(),
        },
      },
    })

    for (const doc of (result.docs ?? []) as StoreViewDailyStatDoc[]) {
      const storeId = normalizeId(doc.store)
      if (storeId == null) continue
      const key = String(storeId)
      const existing = map.get(key) ?? []
      existing.push(doc)
      map.set(key, existing)
    }

    if (!result.hasNextPage) break
    page += 1
  }

  return map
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

    request.payload.logger.info({
      msg: '[calculatePopularityRankings] started',
      aiWeight,
      userWeight,
      lookbackDays,
      trendWindowDays: TREND_WINDOW_DAYS,
    })

    // 1. 데이터 로드
    const [unusedAnalytics, activeSegments, storeViewTotals, trendDailyStats] = await Promise.all([
      loadUnusedAnalytics(request),           // is_used_calc: false인 미반영 레코드만
      loadActiveSegments(request),
      loadStoreViewTotals(request),           // 베이스 유저 점수용 (30일 집계)
      loadRecentDailyStatsForTrend(request),  // 트렌드용 최근 14일만
    ])

    request.payload.logger.info({
      msg: '[calculatePopularityRankings] data loaded',
      unusedAnalyticsCount: unusedAnalytics.length,
      segmentsCount: activeSegments.length,
      storeViewTotalsCount: storeViewTotals.size,
      storesWithTrendData: trendDailyStats.size,
    })

    if (unusedAnalytics.length === 0) {
      request.payload.logger.info({
        msg: '[calculatePopularityRankings] no new analytics to process, skipping',
      })
      return {
        output: {
          aiWeight,
          lookbackDays,
          segmentsProcessed: 0,
          rankingsUpserted: 0,
          markedAnalytics: 0,
          summary: 'No new analytics to process.',
        },
        state: 'succeeded',
      }
    }

    // 2. store별 최신 analytics 중복 제거 (같은 store에 여러 미반영 레코드가 있을 경우 최신 1건만)
    const analyticsByStore = deduplicateAnalyticsByStore(unusedAnalytics)

    let segmentsProcessed = 0
    let rankingsUpserted = 0

    // 3. 세그먼트별 순위 계산 및 저장
    for (const segment of activeSegments) {
      const segmentId = normalizeId(segment.id)
      const segmentName = readText(segment.name)
      if (segmentId == null || !segmentName) continue

      const scored: Array<{
        storeId: string
        tenantId: string
        score: number
        aiScore: number
        userScore: number
        trend: TrendResult
      }> = []

      for (const [storeKey, analytics] of analyticsByStore.entries()) {
        const segmentScores = analytics.segment_scores
        const segmentEntry = segmentScores?.[segmentName]

        // 데이터 부족 매장: global 세그먼트만 허용
        const quantTotal = readNumber(analytics.quantitative_total)
        if (segmentName !== 'global' && quantTotal < MIN_QUANTITATIVE_TOTAL_FOR_SEGMENT) continue

        // global은 segment_scores에서 빠졌더라도 항상 fallback 점수로 포함
        const aiScore =
          segmentName === 'global'
            ? computeGlobalAiScore(analytics)
            : readNumber(segmentEntry?.score ?? null)

        // global 외 세그먼트는 기존과 동일하게 점수 없는 경우 스킵
        if (segmentName !== 'global' && segmentEntry == null) continue
        if (segmentName === 'global' && aiScore <= 0) continue

        // 베이스 유저 점수: store_view_totals recent_30d 집계값 사용
        const viewTotalDoc = storeViewTotals.get(storeKey)
        const userScore = viewTotalDoc ? computeUserSignalScore(viewTotalDoc) : 0

        // 트렌드: 최근 14일 daily stats 기반
        const storeDailyStats = trendDailyStats.get(storeKey) ?? []
        const trend = computeTrend(storeDailyStats)

        // 트렌드 보너스: ratio가 1.0 기준으로 ±10점 범위에서 보정
        // trend는 userWeight 비중 내에서만 반영 (AI 점수 독립성 유지)
        const trendBonus = clamp((trend.ratio - 1.0) * 10, -10, 10)
        const adjustedUserScore = clamp(userScore + trendBonus, 0, 100)

        const finalScore = Number(
          (aiScore * aiWeight + adjustedUserScore * userWeight).toFixed(2),
        )

        scored.push({
          storeId: storeKey,
          tenantId: readText(analytics.tenant_id),
          score: finalScore,
          aiScore,
          userScore,
          trend,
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
          ai_score: item.aiScore,
          user_score: item.userScore,
          ai_weight: aiWeight,
          user_weight: userWeight,
          lookback_days: lookbackDays,
          trend_ratio: item.trend.ratio,
          trend_direction: item.trend.direction,
          trend_consecutive_growth_days: item.trend.consecutiveGrowthDays,
          trend_spike_detected: item.trend.spikeDetected,
          trend_recent_7d_avg: Number(item.trend.recentAvg.toFixed(2)),
          trend_prev_7d_avg: Number(item.trend.prevAvg.toFixed(2)),
          calculated_at: new Date().toISOString(),
          meta: {
            ai_score: item.aiScore,
            user_score: item.userScore,
            ai_weight: aiWeight,
            user_weight: userWeight,
            lookback_days: lookbackDays,
            trend: {
              ratio: item.trend.ratio,
              direction: item.trend.direction,
              consecutive_growth_days: item.trend.consecutiveGrowthDays,
              spike_detected: item.trend.spikeDetected,
              recent_7d_avg: Number(item.trend.recentAvg.toFixed(2)),
              prev_7d_avg: Number(item.trend.prevAvg.toFixed(2)),
            },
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

    // 4. 처리 완료된 analytics를 is_used_calc: true로 마킹
    const usedIds = unusedAnalytics.map((doc) => doc.id).filter((id): id is Id => id != null)
    await markAnalyticsAsUsed(request, usedIds)

    request.payload.logger.info({
      msg: '[calculatePopularityRankings] marked analytics as used',
      markedCount: usedIds.length,
    })

    const summary = `Processed ${segmentsProcessed} segments, upserted ${rankingsUpserted} rankings, marked ${usedIds.length} analytics as used. AI weight: ${aiWeight}, user weight: ${userWeight}, lookback: ${lookbackDays} days.`

    request.payload.logger.info({
      msg: '[calculatePopularityRankings] finished',
      segmentsProcessed,
      rankingsUpserted,
      markedAnalytics: usedIds.length,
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
        markedAnalytics: usedIds.length,
        summary,
      },
      state: 'succeeded',
    }
  },
}
