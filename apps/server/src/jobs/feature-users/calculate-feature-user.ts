import type { PayloadRequest } from 'payload'

import { buildMatchVectorFromFeatureScores } from './feature-vector'
import { FEATURE_TAG_VALUES } from '@/components/Admin/FeatureTagValueField/options'
import { Profile } from '@/payload-types'

type Id = number | string

type JsonRecord = Record<string, unknown>

const FEATURE_SCORE_TYPES = Object.keys(FEATURE_TAG_VALUES) as Array<
  keyof typeof FEATURE_TAG_VALUES
>

type FeatureScoreType = (typeof FEATURE_SCORE_TYPES)[number]

type FeatureTagDoc = JsonRecord & {
  confidence_score?: number | null
  negative_score?: number | null
  reason?: string | null
  score?: number | null
  source?: string | null
  target?: unknown
  type?: string | null
  value?: string | null
  weight?: number | null
}

type FeatureStoreDoc = JsonRecord & {
  match_vector?: Record<string, number> | null
  store?: Id | JsonRecord | null
}

type FeatureSurveyResponseDoc = JsonRecord & {
  id?: Id
  profile?: Id | JsonRecord | null
  resolved_feature_mappings?: Array<
    JsonRecord & {
      confidence_score?: number | null
      negative_score?: number | null
      reason?: string | null
      score?: number | null
      type?: string | null
      value?: string | null
      weight?: number | null
    }
  > | null
  status?: 'in_progress' | 'completed' | 'skipped' | null
  survey_key?: string | null
  updatedAt?: string | null
}

type ReviewDoc = JsonRecord & {
  id?: Id
  ratings?: {
    drink?: number | null
    mood?: number | null
    food?: number | null
    overall?: number | null
    value?: number | null
  } | null
  profiles?: Id | JsonRecord | null
  stores?: Id | JsonRecord | null
}

type StoreLikeDoc = JsonRecord & {
  stores?: Id | JsonRecord | null
}

type ReviewLikeDoc = JsonRecord & {
  reviews?: Id | JsonRecord | null
}

type StoreViewEventDoc = JsonRecord & {
  action_metrics?: JsonRecord | null
  id?: Id
  is_used_calc?: boolean | null
  store?: Id | JsonRecord | null
}

type FeatureContribution = {
  confidenceWeightSum: number
  confidenceWeightTotal: number
  negativeScoreSum: number
  negativeScoreTotal: number
  reasons: string[]
  scoreSum: number
  scoreTotal: number
  sources: Set<string>
  type: FeatureScoreType
  value: string
  weightSum: number
}

export type FeatureUserCalculationResult = {
  confidence_score: number
  feature_scores: Array<{
    confidence_score: number
    negative_score: number
    reason: string
    score: number
    source: string
    type: FeatureScoreType
    value: string
    weight: number
  }>
  last_calculated_at: string
  match_vector: Record<string, number>
  preference_completeness: number
  should_update: boolean
  skip_reason?: string
  strong_preferences: Array<{
    label: { en: string; ja: string; ko: string }
    score: number
    type: FeatureScoreType
    value: string
  }>
  summary: { en: string; ja: string; ko: string }
  used_store_view_event_ids: Id[]
  weak_preferences: Array<{
    label: { en: string; ja: string; ko: string }
    reason: string
    score: number
    type: FeatureScoreType
    value: string
  }>
  status: 'active' | 'draft' | 'needs_update'
}

const SOURCE_WEIGHTS = {
  feature_tags: 1,
  feature_survey_responses: 1.5,
  review_likes: 0.2,
  reviews: 0.3,
  store_likes: 0.45,
  store_view_events: 0.25,
} as const

const SOURCE_CONFIDENCE = {
  feature_tags: 0.95,
  feature_survey_responses: 1,
  review_likes: 0.35,
  reviews: 0.55,
  store_likes: 0.8,
  store_view_events: 0.45,
} as const

const REVIEW_RATING_WEIGHTS = {
  negative: 0.35,
  positive: 1,
  neutral: 0.1,
} as const

const STORE_VIEW_ACTION_WEIGHTS = {
  call_tap: 1,
  google_open: 0.7,
  instagram_open: 0.6,
  map_open: 1.15,
  menu_modal_open: 0.5,
  official_link_open: 0.9,
  photo_open: 0.4,
  review_write_open: 0.6,
  tabelog_open: 0.7,
} as const

const SCORE_LIMITS = {
  max: 10,
  min: 0,
  vectorMax: 1,
  vectorMin: 0,
} as const

const CALCULATION_LIMITS = {
  feature_tags: 500,
  feature_survey_responses: 20,
  review_likes: 40,
  reviews: 30,
  store_likes: 40,
  store_view_events: 50,
} as const

const TYPE_BONUS = {
  age_group: 0.9,
  budget: 1.05,
  companions: 0.95,
  drink: 1.15,
  food: 1.1,
  gender_group: 0.9,
  mood: 1.12,
  nationality: 0.9,
  purpose: 1.05,
  store_type: 1.03,
} as const

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function roundToOne(value: number) {
  return Math.round(value * 10) / 10
}

function normalizeKey(type: string, value: string) {
  return `${type}:${value}`.toLowerCase()
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null
}

function asId(value: unknown): Id | null {
  if (typeof value === 'string' || typeof value === 'number') {
    return value
  }

  if (isRecord(value)) {
    const maybeId = value.id
    if (typeof maybeId === 'string' || typeof maybeId === 'number') {
      return maybeId
    }
  }

  return null
}

function parseFeatureTagTarget(value: unknown): {
  relationTo: 'profiles' | 'stores'
  value: Id
} | null {
  if (!isRecord(value)) return null

  const relationTo =
    value.relationTo === 'profiles' || value.relationTo === 'stores'
      ? value.relationTo
      : null
  const targetValue = asId(value.value)

  if (!relationTo || targetValue == null) {
    return null
  }

  return {
    relationTo,
    value: targetValue,
  }
}

function asNumber(value: unknown, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asString(value: unknown, fallback = '') {
  return typeof value === 'string' ? value : fallback
}

function asFeatureScoreType(value: unknown): FeatureScoreType | null {
  const normalized = asString(value).toLowerCase()
  return FEATURE_SCORE_TYPES.includes(normalized as FeatureScoreType)
    ? (normalized as FeatureScoreType)
    : null
}

function getReason(value: unknown, fallback: string) {
  const text = asString(value, '').trim()
  return text || fallback
}

function createContribution(args: {
  confidence: number
  negativeScore?: number
  reason: string
  score: number
  source: string
  type: FeatureScoreType
  value: string
  weight: number
}) {
  const {
    confidence,
    negativeScore = 0,
    reason,
    score,
    source,
    type,
    value,
    weight,
  } = args
  return {
    confidence,
    negativeScore,
    reason,
    score,
    source,
    type,
    value,
    weight,
  }
}

function mergeContribution(
  bucket: Map<string, FeatureContribution>,
  contribution: ReturnType<typeof createContribution>,
) {
  if (!contribution.type || !contribution.value) return

  const key = normalizeKey(contribution.type, contribution.value)
  const current = bucket.get(key)

  if (!current) {
    bucket.set(key, {
      confidenceWeightSum: contribution.confidence * contribution.weight,
      confidenceWeightTotal: contribution.weight,
      negativeScoreSum: contribution.negativeScore * contribution.weight,
      negativeScoreTotal: contribution.weight,
      reasons: contribution.reason ? [contribution.reason] : [],
      scoreSum: contribution.score * contribution.weight,
      scoreTotal: contribution.weight,
      sources: new Set([contribution.source]),
      type: contribution.type,
      value: contribution.value,
      weightSum: contribution.weight,
    })
    return
  }

  current.confidenceWeightSum += contribution.confidence * contribution.weight
  current.confidenceWeightTotal += contribution.weight
  current.negativeScoreSum += contribution.negativeScore * contribution.weight
  current.negativeScoreTotal += contribution.weight
  current.scoreSum += contribution.score * contribution.weight
  current.scoreTotal += contribution.weight
  current.sources.add(contribution.source)
  current.weightSum += contribution.weight
  if (contribution.reason) {
    current.reasons.push(contribution.reason)
  }
}

function finalizeContributions(
  bucket: Map<string, FeatureContribution>,
): FeatureUserCalculationResult['feature_scores'] {
  return [...bucket.values()]
    .map((item) => {
      const score =
        item.scoreTotal > 0
          ? roundToOne(
              clamp(
                item.scoreSum / item.scoreTotal,
                SCORE_LIMITS.min,
                SCORE_LIMITS.max,
              ),
            )
          : 0
      const negative_score =
        item.negativeScoreTotal > 0
          ? roundToOne(
              clamp(
                item.negativeScoreSum / item.negativeScoreTotal,
                SCORE_LIMITS.min,
                SCORE_LIMITS.max,
              ),
            )
          : 0
      const confidence_score =
        item.confidenceWeightTotal > 0
          ? roundToOne(
              clamp(
                item.confidenceWeightSum / item.confidenceWeightTotal,
                0,
                1,
              ),
            )
          : 0

      return {
        confidence_score,
        negative_score,
        reason: item.reasons.join(' / ').slice(0, 300),
        score,
        source: [...item.sources].sort().join(','),
        type: item.type,
        value: item.value,
        weight: roundToOne(clamp(item.weightSum, 0, SCORE_LIMITS.max)),
      }
    })
    .filter((item) => item.score > 0 || item.negative_score > 0)
    .sort(
      (left, right) =>
        right.score - left.score ||
        right.confidence_score - left.confidence_score,
    )
}

function buildLabel(type: FeatureScoreType, value: string) {
  const label = value.replaceAll('_', ' ')
  return {
    en: label,
    ja: label,
    ko: label,
  }
}

function buildSummary(args: {
  active: boolean
  featureTagCount: number
  surveyResponseCount: number
  reviewCount: number
  storeLikeCount: number
  usedStoreViewEventCount: number
}) {
  const {
    active,
    featureTagCount,
    surveyResponseCount,
    reviewCount,
    storeLikeCount,
    usedStoreViewEventCount,
  } = args

  if (!active) {
    return {
      en: 'Not enough signals yet to update user preferences.',
      ja: 'まだユーザーの好みを更新するための信号が不足しています。',
      ko: '아직 유저 취향을 갱신할 만큼의 신호가 부족합니다.',
    }
  }

  return {
    en: `Preferences refreshed from ${featureTagCount} explicit tags, ${surveyResponseCount} survey responses, ${usedStoreViewEventCount} store view events, ${reviewCount} reviews, and ${storeLikeCount} likes.`,
    ja: `${featureTagCount}件の明示的タグ、${surveyResponseCount}件のアンケート回答、${usedStoreViewEventCount}件の閲覧イベント、${reviewCount}件のレビュー、${storeLikeCount}件のいいねをもとに好み情報を更新しました。`,
    ko: `${featureTagCount}개 명시 태그, ${surveyResponseCount}개 설문 응답, ${usedStoreViewEventCount}개 탐색 이벤트, ${reviewCount}개 리뷰, ${storeLikeCount}개 좋아요를 바탕으로 취향 정보를 갱신했습니다.`,
  }
}

function scoreToVectorValue(score: number) {
  return roundToOne(
    clamp(score / 10, SCORE_LIMITS.vectorMin, SCORE_LIMITS.vectorMax),
  )
}

function mergeVectorIntoContributions(
  bucket: Map<string, FeatureContribution>,
  vector: Record<string, number>,
  args: {
    confidence?: number
    reason: string
    source: keyof typeof SOURCE_WEIGHTS
    intensity: number
    negative: boolean
  },
) {
  const confidence = args.confidence ?? SOURCE_CONFIDENCE[args.source]
  const sourceWeight = SOURCE_WEIGHTS[args.source]

  for (const [key, value] of Object.entries(vector)) {
    const normalizedKey = key.toLowerCase()
    const [rawType, valueName] = normalizedKey.split(':', 2)
    const type = asFeatureScoreType(rawType)
    if (!type || !valueName) continue

    const typeBonus = TYPE_BONUS[type as keyof typeof TYPE_BONUS] ?? 1
    const score = clamp(
      value * 10 * args.intensity * sourceWeight * typeBonus,
      0,
      10,
    )
    if (score <= 0) continue

    mergeContribution(
      bucket,
      createContribution({
        confidence,
        negativeScore: args.negative ? score : 0,
        reason: args.reason,
        score: args.negative ? 0 : score,
        source: args.source,
        type,
        value: valueName,
        weight: args.intensity * sourceWeight,
      }),
    )
  }
}

function getActionIntentScore(actionMetrics: unknown) {
  if (!isRecord(actionMetrics)) return 0

  let total = 0
  for (const [action, weight] of Object.entries(STORE_VIEW_ACTION_WEIGHTS)) {
    const metrics = actionMetrics[action]
    const count = isRecord(metrics) ? asNumber(metrics.count, 0) : 0
    if (count <= 0) continue
    total += count * weight
  }

  return clamp(total / 4, 0, 1)
}

async function fetchDocs<T extends JsonRecord>(
  req: PayloadRequest,
  args: {
    collection: string
    limit?: number
    where?: Record<string, unknown>
  },
) {
  const find = req.payload.find as unknown as (query: {
    collection: string
    depth: number
    limit: number
    overrideAccess: boolean
    pagination: boolean
    where?: unknown
  }) => Promise<{ docs?: T[] }>

  const result = await find({
    collection: args.collection,
    depth: 0,
    limit: args.limit ?? 100,
    overrideAccess: true,
    pagination: false,
    where: args.where as unknown,
  })
  return (result.docs ?? []) as unknown as T[]
}

export async function calculateFeatureUser(args: {
  profile: Profile
  req: PayloadRequest
}): Promise<FeatureUserCalculationResult> {
  const { profile, req } = args
  const profileId = asId(profile.id)

  if (profileId == null) {
    return {
      confidence_score: 0,
      feature_scores: [],
      last_calculated_at: new Date().toISOString(),
      match_vector: {},
      preference_completeness: 0,
      should_update: false,
      skip_reason: 'Profile id is missing.',
      strong_preferences: [],
      summary: buildSummary({
        active: false,
        featureTagCount: 0,
        surveyResponseCount: 0,
        reviewCount: 0,
        storeLikeCount: 0,
        usedStoreViewEventCount: 0,
      }),
      used_store_view_event_ids: [],
      weak_preferences: [],
      status: 'draft',
    }
  }

  const surveyResponses = await fetchDocs<FeatureSurveyResponseDoc>(req, {
    collection: 'feature_survey_responses',
    limit: CALCULATION_LIMITS.feature_survey_responses,
    where: {
      and: [
        {
          profile: { equals: profileId },
        },
        {
          status: { not_equals: 'skipped' },
        },
      ],
    },
  })

  const surveyResponseByKey = new Map<string, FeatureSurveyResponseDoc>()
  for (const response of [...surveyResponses].sort((left, right) =>
    String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')),
  )) {
    const surveyKey = asString(response.survey_key, '').trim()
    const responseKey = surveyKey || `response:${asId(response.id) ?? ''}`
    if (!responseKey || surveyResponseByKey.has(responseKey)) continue
    surveyResponseByKey.set(responseKey, response)
  }

  if (surveyResponseByKey.size > 0) {
    const contributions = new Map<string, FeatureContribution>()

    for (const response of surveyResponseByKey.values()) {
      const resolvedMappings = Array.isArray(response.resolved_feature_mappings)
        ? response.resolved_feature_mappings
        : []

      for (const mapping of resolvedMappings) {
        const type = asFeatureScoreType(mapping.type)
        const value = asString(mapping.value).toLowerCase()
        if (!type || !value) continue

        mergeContribution(
          contributions,
          createContribution({
            confidence: clamp(
              asNumber(
                mapping.confidence_score,
                SOURCE_CONFIDENCE.feature_survey_responses,
              ),
              0,
              1,
            ),
            negativeScore: clamp(asNumber(mapping.negative_score, 0), 0, SCORE_LIMITS.max),
            reason: getReason(
              mapping.reason,
              `survey response ${response.survey_key ?? ''}`.trim(),
            ),
            score: clamp(asNumber(mapping.score, 0), 0, SCORE_LIMITS.max),
            source: 'feature_survey_responses',
            type,
            value,
            weight: 1,
          }),
        )
      }
    }

    const feature_scores = finalizeContributions(contributions)
    const match_vector = buildMatchVectorFromFeatureScores(feature_scores)
    const surveyResponseCount = surveyResponseByKey.size

    if (feature_scores.length === 0) {
      return {
        confidence_score: 0,
        feature_scores,
        last_calculated_at: new Date().toISOString(),
        match_vector,
        preference_completeness: 0,
        should_update: false,
        skip_reason: 'No usable survey contributions were produced.',
        strong_preferences: [],
        summary: buildSummary({
          active: false,
          featureTagCount: 0,
          surveyResponseCount,
          reviewCount: 0,
          storeLikeCount: 0,
          usedStoreViewEventCount: 0,
        }),
        used_store_view_event_ids: [],
        weak_preferences: [],
        status: 'draft',
      }
    }

    const confidence_score = clamp(
      feature_scores.reduce((sum, item) => sum + item.confidence_score, 0) /
        feature_scores.length,
      0,
      1,
    )

    const preference_completeness = clamp(
      (Math.min(surveyResponseCount, 5) / 5) * 0.25,
      0,
      1,
    )

    const strong_preferences = feature_scores.slice(0, 8).map((item) => ({
      label: buildLabel(item.type, item.value),
      score: item.score,
      type: item.type,
      value: item.value,
    }))

    const weak_preferences = [...feature_scores]
      .filter((item) => item.score <= 4 || item.confidence_score <= 0.5)
      .sort(
        (left, right) =>
          left.score - right.score ||
          left.confidence_score - right.confidence_score,
      )
      .slice(0, 8)
      .map((item) => ({
        label: buildLabel(item.type, item.value),
        reason: item.reason,
        score: item.score,
        type: item.type,
        value: item.value,
      }))

    return {
      confidence_score,
      feature_scores,
      last_calculated_at: new Date().toISOString(),
      match_vector,
      preference_completeness,
      should_update: true,
      strong_preferences,
      summary: buildSummary({
        active: true,
        featureTagCount: 0,
        surveyResponseCount,
        reviewCount: 0,
        storeLikeCount: 0,
        usedStoreViewEventCount: 0,
      }),
      used_store_view_event_ids: [],
      weak_preferences,
      status: 'active',
    }
  }

  const pendingStoreViewEvents = await fetchDocs<StoreViewEventDoc>(req, {
    collection: 'store_view_events',
    limit: CALCULATION_LIMITS.store_view_events,
    where: {
      and: [
        { profile: { equals: profileId } },
        {
          or: [
            { is_used_calc: { equals: false } },
            { is_used_calc: { not_equals: true } },
          ],
        },
      ],
    },
  })

  if (pendingStoreViewEvents.length === 0) {
    return {
      confidence_score: 0,
      feature_scores: [],
      last_calculated_at: new Date().toISOString(),
      match_vector: {},
      preference_completeness: 0,
      should_update: false,
      skip_reason: 'No unused store_view_events found.',
      strong_preferences: [],
      summary: buildSummary({
        active: false,
        featureTagCount: 0,
        surveyResponseCount: 0,
        reviewCount: 0,
        storeLikeCount: 0,
        usedStoreViewEventCount: 0,
      }),
      used_store_view_event_ids: [],
      weak_preferences: [],
      status: 'draft',
    }
  }

  const reviews = await fetchDocs<ReviewDoc>(req, {
    collection: 'reviews',
    limit: CALCULATION_LIMITS.reviews,
    where: {
      profiles: { equals: profileId },
    },
  })

  const storeLikes = await fetchDocs<StoreLikeDoc>(req, {
    collection: 'store-likes',
    limit: CALCULATION_LIMITS.store_likes,
    where: {
      profile: { equals: profileId },
    },
  })

  const reviewLikes = await fetchDocs<ReviewLikeDoc>(req, {
    collection: 'review-likes',
    limit: CALCULATION_LIMITS.review_likes,
    where: {
      profile: { equals: profileId },
    },
  })

  const storeIds = new Set<Id>()
  for (const event of pendingStoreViewEvents) {
    const storeId = asId(event.store)
    if (storeId != null) storeIds.add(storeId)
  }
  for (const review of reviews) {
    const storeId = asId(review.stores)
    if (storeId != null) storeIds.add(storeId)
  }
  for (const like of storeLikes) {
    const storeId = asId(like.stores)
    if (storeId != null) storeIds.add(storeId)
  }

  const likedReviewIds = new Set<Id>()
  for (const like of reviewLikes) {
    const reviewId = asId(like.reviews)
    if (reviewId != null) likedReviewIds.add(reviewId)
  }

  const likedReviews =
    likedReviewIds.size > 0
      ? await fetchDocs<ReviewDoc>(req, {
          collection: 'reviews',
          limit: CALCULATION_LIMITS.review_likes,
          where: {
            id: { in: [...likedReviewIds] },
          },
        })
      : []

  for (const review of likedReviews) {
    const storeId = asId(review.stores)
    if (storeId != null) storeIds.add(storeId)
  }

  const storeFeatures = storeIds.size
    ? await fetchDocs<FeatureStoreDoc>(req, {
        collection: 'feature_stores',
        limit: Math.max(storeIds.size, 1),
        where: {
          store: { in: [...storeIds] },
        },
      })
    : []

  const featureTags = await fetchDocs<FeatureTagDoc>(req, {
    collection: 'feature_tags',
    limit: CALCULATION_LIMITS.feature_tags,
  })

  const storeVectorByStoreId = new Map<Id, Record<string, number>>()
  for (const featureStore of storeFeatures) {
    const storeId = asId(featureStore.store)
    if (storeId == null) continue
    const matchVector = featureStore.match_vector ?? {}
    if (Object.keys(matchVector).length > 0) {
      storeVectorByStoreId.set(storeId, matchVector)
    }
  }

  const profileFeatureTags: FeatureTagDoc[] = []
  const groupedFallbackTags = new Map<Id, Record<string, number>>()

  for (const tag of featureTags) {
    const target = parseFeatureTagTarget(tag.target)
    if (!target) continue

    const type = asFeatureScoreType(tag.type)
    const value = asString(tag.value).toLowerCase()
    if (!type || !value) continue

    if (target.relationTo === 'profiles' && target.value === profileId) {
      profileFeatureTags.push(tag)
      continue
    }

    if (target.relationTo !== 'stores' || !storeIds.has(target.value)) {
      continue
    }

    const key = normalizeKey(type, value)
    const current = groupedFallbackTags.get(target.value) ?? {}
    const normalizedScore = scoreToVectorValue(
      clamp(
        asNumber(tag.score, 0) * asNumber(tag.weight, 1),
        0,
        SCORE_LIMITS.max,
      ),
    )
    current[key] = Math.max(current[key] ?? 0, normalizedScore)
    groupedFallbackTags.set(target.value, current)
  }

  for (const [targetId, vector] of groupedFallbackTags) {
    if (!storeVectorByStoreId.has(targetId)) {
      storeVectorByStoreId.set(targetId, vector)
    }
  }

  const contributions = new Map<string, FeatureContribution>()

  for (const tag of profileFeatureTags) {
    const type = asFeatureScoreType(tag.type)
    const value = asString(tag.value).toLowerCase()
    if (!type || !value) continue

    mergeContribution(
      contributions,
      createContribution({
        confidence: clamp(
          asNumber(tag.confidence_score, SOURCE_CONFIDENCE.feature_tags),
          0,
          1,
        ),
        negativeScore: clamp(
          asNumber(tag.negative_score, 0) * asNumber(tag.weight, 1),
          0,
          SCORE_LIMITS.max,
        ),
        reason: getReason(tag.reason, 'profile feature tag'),
        score: clamp(
          asNumber(tag.score, 0) * asNumber(tag.weight, 1),
          0,
          SCORE_LIMITS.max,
        ),
        source: asString(tag.source, 'feature_tags') || 'feature_tags',
        type,
        value,
        weight: asNumber(tag.weight, 1) * SOURCE_WEIGHTS.feature_tags,
      }),
    )
  }

  for (const response of surveyResponseByKey.values()) {
    // Survey answers are explicit user signals, so keep them at full strength
    // whether the response is still in progress or already completed.
    const responseWeight = response.status === 'completed' ? 1.05 : 1
    const resolvedMappings = Array.isArray(response.resolved_feature_mappings)
      ? response.resolved_feature_mappings
      : []

    for (const mapping of resolvedMappings) {
      const type = asFeatureScoreType(mapping.type)
      const value = asString(mapping.value).toLowerCase()
      if (!type || !value) continue

      const itemWeight =
        asNumber(mapping.weight, 1) *
        SOURCE_WEIGHTS.feature_survey_responses *
        responseWeight

      mergeContribution(
        contributions,
        createContribution({
          confidence: clamp(
            Math.max(
              asNumber(mapping.confidence_score, 0),
              SOURCE_CONFIDENCE.feature_survey_responses,
            ),
            0,
            1,
          ),
          negativeScore: clamp(
            asNumber(mapping.negative_score, 0) * itemWeight,
            0,
            SCORE_LIMITS.max,
          ),
          reason: getReason(
            mapping.reason,
            `survey response ${response.survey_key ?? ''}`.trim(),
          ),
          score: clamp(
            asNumber(mapping.score, 0) * itemWeight,
            0,
            SCORE_LIMITS.max,
          ),
          source: 'feature_survey_responses',
          type,
          value,
          weight: itemWeight,
        }),
      )
    }
  }

  for (const event of pendingStoreViewEvents) {
    const storeId = asId(event.store)
    if (storeId == null) continue

    const storeVector = storeVectorByStoreId.get(storeId)
    if (!storeVector || Object.keys(storeVector).length === 0) continue

    const intentScore = getActionIntentScore(event.action_metrics)
    if (intentScore <= 0) continue

    mergeVectorIntoContributions(contributions, storeVector, {
      confidence: SOURCE_CONFIDENCE.store_view_events,
      intensity: intentScore,
      negative: false,
      reason: 'store view action metrics',
      source: 'store_view_events',
    })
  }

  for (const review of reviews) {
    const storeId = asId(review.stores)
    if (storeId == null) continue

    const storeVector = storeVectorByStoreId.get(storeId)
    if (!storeVector || Object.keys(storeVector).length === 0) continue

    const overall = asNumber(review.ratings?.overall, 0)
    const source = 'reviews' as const

    if (overall >= 4) {
      const positiveFactor = clamp((overall - 3) / 2, 0, 1)
      mergeVectorIntoContributions(contributions, storeVector, {
        confidence: SOURCE_CONFIDENCE[source],
        intensity: positiveFactor,
        negative: false,
        reason: `review overall ${overall}`,
        source,
      })
    } else if (overall <= 2) {
      mergeVectorIntoContributions(contributions, storeVector, {
        confidence: SOURCE_CONFIDENCE[source],
        intensity:
          clamp((3 - overall) / 2, 0, 1) * REVIEW_RATING_WEIGHTS.negative,
        negative: true,
        reason: `review overall ${overall}`,
        source,
      })
    } else {
      mergeVectorIntoContributions(contributions, storeVector, {
        confidence: SOURCE_CONFIDENCE[source],
        intensity: REVIEW_RATING_WEIGHTS.neutral,
        negative: false,
        reason: `review overall ${overall}`,
        source,
      })
    }
  }

  for (const like of storeLikes) {
    const storeId = asId(like.stores)
    if (storeId == null) continue

    const storeVector = storeVectorByStoreId.get(storeId)
    if (!storeVector || Object.keys(storeVector).length === 0) continue

    mergeVectorIntoContributions(contributions, storeVector, {
      confidence: SOURCE_CONFIDENCE.store_likes,
      intensity: 1,
      negative: false,
      reason: 'store like',
      source: 'store_likes',
    })
  }

  for (const like of reviewLikes) {
    const reviewId = asId(like.reviews)
    if (reviewId == null) continue

    const review = likedReviews.find((item) => asId(item.id) === reviewId)
    const storeId = review ? asId(review.stores) : null
    if (storeId == null) continue

    const overall = asNumber(review?.ratings?.overall, 0)
    if (overall < 4) continue

    const storeVector = storeVectorByStoreId.get(storeId)
    if (!storeVector || Object.keys(storeVector).length === 0) continue

    mergeVectorIntoContributions(contributions, storeVector, {
      confidence: SOURCE_CONFIDENCE.review_likes,
      intensity: clamp(overall / 5, 0.5, 1),
      negative: false,
      reason: 'liked review',
      source: 'review_likes',
    })
  }

  const feature_scores = finalizeContributions(contributions)
  const match_vector = buildMatchVectorFromFeatureScores(feature_scores)
  const featureTagCount = profileFeatureTags.length
  const surveyResponseCount = surveyResponseByKey.size
  const usedStoreViewEventCount = pendingStoreViewEvents.length
  const reviewCount = reviews.length
  const storeLikeCount = storeLikes.length
  const reviewLikeCount = reviewLikes.length

  if (feature_scores.length === 0) {
    return {
      confidence_score: 0,
      feature_scores,
      last_calculated_at: new Date().toISOString(),
      match_vector,
      preference_completeness: 0,
      should_update: false,
      skip_reason: 'No usable feature contributions were produced.',
      strong_preferences: [],
      summary: buildSummary({
        active: false,
        featureTagCount,
        surveyResponseCount,
        reviewCount,
        storeLikeCount,
        usedStoreViewEventCount,
      }),
      used_store_view_event_ids: pendingStoreViewEvents
        .map((item) => item.id)
        .filter((value): value is Id => value != null),
      weak_preferences: [],
      status: 'draft',
    }
  }

  const confidence_score = clamp(
    feature_scores.reduce((sum, item) => sum + item.confidence_score, 0) /
      feature_scores.length,
    0,
    1,
  )

  const preference_completeness = clamp(
    [
      (Math.min(featureTagCount, 8) / 8) * 0.35,
      (Math.min(surveyResponseCount, 5) / 5) * 0.25,
      (Math.min(usedStoreViewEventCount, 10) / 10) * 0.15,
      (Math.min(reviewCount, 10) / 10) * 0.15,
      (Math.min(storeLikeCount, 10) / 10) * 0.05,
      (Math.min(reviewLikeCount, 10) / 10) * 0.05,
    ].reduce((sum, value) => sum + value, 0),
    0,
    1,
  )

  const strong_preferences = feature_scores.slice(0, 8).map((item) => ({
    label: buildLabel(item.type, item.value),
    score: item.score,
    type: item.type,
    value: item.value,
  }))

  const weak_preferences = [...feature_scores]
    .filter((item) => item.score <= 4 || item.confidence_score <= 0.5)
    .sort(
      (left, right) =>
        left.score - right.score ||
        left.confidence_score - right.confidence_score,
    )
    .slice(0, 8)
    .map((item) => ({
      label: buildLabel(item.type, item.value),
      reason: item.reason,
      score: item.score,
      type: item.type,
      value: item.value,
    }))

  return {
    confidence_score,
    feature_scores,
    last_calculated_at: new Date().toISOString(),
    match_vector,
    preference_completeness,
    should_update: true,
    strong_preferences,
    summary: buildSummary({
      active: true,
      featureTagCount,
      surveyResponseCount,
      reviewCount,
      storeLikeCount,
      usedStoreViewEventCount,
    }),
    used_store_view_event_ids: pendingStoreViewEvents
      .map((item) => item.id)
      .filter((value): value is Id => value != null),
    weak_preferences,
    status: 'active',
  }
}
