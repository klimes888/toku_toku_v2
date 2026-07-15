import type { PayloadRequest } from 'payload'

import { buildMatchVectorFromFeatureScores } from './feature-vector'
import {
  FEATURE_TAG_VALUES,
  type FeatureTagType,
} from '@/components/Admin/FeatureTagValueField/options'
import type { FeatureUserCalculationResult } from './calculate-feature-user'

type Id = number | string

type JsonRecord = Record<string, unknown>

type FeatureSurveyResponseDoc = JsonRecord & {
  id?: Id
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
  survey_type?: string | null
  updatedAt?: string | null
}

export type FeatureUserSurveyCalculationResult = FeatureUserCalculationResult & {
  latest_survey_response_at: string | null
  survey_response_count: number
  survey_type_count: number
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
  type: FeatureTagType
  value: string
  weightSum: number
}

const FEATURE_SCORE_TYPES = Object.keys(FEATURE_TAG_VALUES) as Array<FeatureTagType>

const SCORE_LIMITS = {
  max: 10,
  min: 0,
} as const

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function roundToOne(value: number) {
  return Math.round(value * 10) / 10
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

function asNumber(value: unknown, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asString(value: unknown, fallback = '') {
  return typeof value === 'string' ? value : fallback
}

function asFeatureScoreType(value: unknown): FeatureTagType | null {
  const normalized = asString(value).toLowerCase()
  return FEATURE_SCORE_TYPES.includes(normalized as FeatureTagType)
    ? (normalized as FeatureTagType)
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
  type: FeatureTagType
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

function normalizeKey(type: string, value: string) {
  return `${type}:${value}`.toLowerCase()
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
          ? roundToOne(clamp(item.confidenceWeightSum / item.confidenceWeightTotal, 0, 1))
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
        right.score - left.score || right.confidence_score - left.confidence_score,
    )
}

function buildLabel(value: string) {
  const label = value.replaceAll('_', ' ')
  return {
    en: label,
    ja: label,
    ko: label,
  }
}

function buildSummary(args: {
  active: boolean
  surveyResponseCount: number
  surveyTypeCount: number
}) {
  const { active, surveyResponseCount, surveyTypeCount } = args

  if (!active) {
    return {
      en: 'No survey-based preference profile has been calculated yet.',
      ja: 'アンケートベースの好み情報はまだ計算されていません。',
      ko: '설문 기반 취향 정보가 아직 계산되지 않았습니다.',
    }
  }

  return {
    en: `Survey preference profile refreshed from ${surveyResponseCount} responses across ${surveyTypeCount} survey types.`,
    ja: `${surveyResponseCount}件の回答と${surveyTypeCount}種類のアンケートをもとに、アンケート用の好み情報を更新しました。`,
    ko: `${surveyResponseCount}개 응답과 ${surveyTypeCount}개 설문 유형을 바탕으로 설문용 취향 정보를 갱신했습니다.`,
  }
}

async function fetchSurveyResponses(
  req: PayloadRequest,
  profileId: Id,
): Promise<FeatureSurveyResponseDoc[]> {
  const result = await req.payload.find({
    collection: 'feature_survey_responses',
    depth: 0,
    limit: 50,
    overrideAccess: true,
    pagination: false,
    where: {
      and: [
        {
          profile: {
            equals: profileId,
          },
        },
        {
          status: {
            not_equals: 'skipped',
          },
        },
      ],
    },
  })

  return (result.docs as unknown as FeatureSurveyResponseDoc[]) ?? []
}

export async function calculateFeatureUserSurvey(args: {
  profile: { id?: Id | null }
  req: PayloadRequest
}): Promise<FeatureUserSurveyCalculationResult> {
  const profileId = args.profile.id
  if (profileId == null) {
    const now = new Date().toISOString()
    return {
      confidence_score: 0,
      feature_scores: [],
      latest_survey_response_at: null,
      last_calculated_at: now,
      match_vector: {},
      preference_completeness: 0,
      should_update: false,
      skip_reason: 'Missing profile id.',
      strong_preferences: [],
      summary: buildSummary({
        active: false,
        surveyResponseCount: 0,
        surveyTypeCount: 0,
      }),
      survey_response_count: 0,
      survey_type_count: 0,
      used_store_view_event_ids: [],
      weak_preferences: [],
      status: 'draft',
    }
  }

  const surveyResponses = await fetchSurveyResponses(args.req, profileId)
  const surveyResponseByKey = new Map<string, FeatureSurveyResponseDoc>()

  for (const response of [...surveyResponses].sort((left, right) =>
    String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')),
  )) {
    const surveyKey = asString(response.survey_key, '').trim()
    const responseKey = surveyKey || `response:${asId(response.id) ?? ''}`
    if (!responseKey || surveyResponseByKey.has(responseKey)) continue
    surveyResponseByKey.set(responseKey, response)
  }

  const contributions = new Map<string, FeatureContribution>()
  const surveyTypeSet = new Set<string>()
  let latestSurveyResponseAt: string | null = null

  for (const response of surveyResponseByKey.values()) {
    const responseWeight = response.status === 'completed' ? 1.05 : 1
    const resolvedMappings = Array.isArray(response.resolved_feature_mappings)
      ? response.resolved_feature_mappings
      : []

    if (response.survey_type) {
      surveyTypeSet.add(response.survey_type)
    }

    if (response.updatedAt) {
      latestSurveyResponseAt =
        latestSurveyResponseAt == null
          ? response.updatedAt
          : String(response.updatedAt).localeCompare(latestSurveyResponseAt) > 0
            ? response.updatedAt
            : latestSurveyResponseAt
    }

    for (const mapping of resolvedMappings) {
      const type = asFeatureScoreType(mapping.type)
      const value = asString(mapping.value).toLowerCase()
      if (!type || !value) continue

      mergeContribution(
        contributions,
        createContribution({
          confidence: clamp(
            Math.max(asNumber(mapping.confidence_score, 0), 0.98),
            0,
            1,
          ),
          negativeScore: clamp(asNumber(mapping.negative_score, 0) * responseWeight, 0, 10),
          reason: getReason(mapping.reason, `survey response ${response.survey_key ?? ''}`.trim()),
          score: clamp(asNumber(mapping.score, 0) * responseWeight * 1.5, 0, 10),
          source: 'feature_user_surveys',
          type,
          value,
          weight: clamp(asNumber(mapping.weight, 1) * responseWeight, 0, 10),
        }),
      )
    }
  }

  const feature_scores = finalizeContributions(contributions)
  const match_vector = buildMatchVectorFromFeatureScores(feature_scores)
  const surveyResponseCount = surveyResponseByKey.size
  const surveyTypeCount = surveyTypeSet.size
  const featureTypeCount = new Set(feature_scores.map((item) => item.type)).size
  const confidence_score = clamp(
    feature_scores.length > 0
      ? feature_scores.reduce((sum, item) => sum + item.confidence_score, 0) /
          feature_scores.length
      : 0,
    0,
    1,
  )

  if (feature_scores.length === 0) {
    return {
      confidence_score: 0,
      feature_scores,
      latest_survey_response_at: latestSurveyResponseAt,
      last_calculated_at: new Date().toISOString(),
      match_vector,
      preference_completeness: 0,
      should_update: false,
      skip_reason: 'No usable survey feature contributions were produced.',
      strong_preferences: [],
      summary: buildSummary({
        active: false,
        surveyResponseCount,
        surveyTypeCount,
      }),
      survey_response_count: surveyResponseCount,
      survey_type_count: surveyTypeCount,
      used_store_view_event_ids: [],
      weak_preferences: [],
      status: 'draft',
    }
  }

  const preference_completeness = clamp(
    [
      (Math.min(surveyResponseCount, 5) / 5) * 0.45,
      (Math.min(feature_scores.length, 8) / 8) * 0.35,
      (Math.min(featureTypeCount, 5) / 5) * 0.2,
    ].reduce((sum, value) => sum + value, 0),
    0,
    1,
  )

  const strong_preferences = feature_scores.slice(0, 8).map((item) => ({
    label: buildLabel(item.value),
    score: item.score,
    type: item.type,
    value: item.value,
  }))

  const weak_preferences = [...feature_scores]
    .filter((item) => item.score <= 4 || item.confidence_score <= 0.5)
    .sort(
      (left, right) =>
        left.score - right.score || left.confidence_score - right.confidence_score,
    )
    .slice(0, 8)
    .map((item) => ({
      label: buildLabel(item.value),
      reason: item.reason,
      score: item.score,
      type: item.type,
      value: item.value,
    }))

  return {
    confidence_score,
    feature_scores,
    latest_survey_response_at: latestSurveyResponseAt,
    last_calculated_at: new Date().toISOString(),
    match_vector,
    preference_completeness,
    should_update: true,
    strong_preferences,
    summary: buildSummary({
      active: true,
      surveyResponseCount,
      surveyTypeCount,
    }),
    survey_response_count: surveyResponseCount,
    survey_type_count: surveyTypeCount,
    used_store_view_event_ids: [],
    weak_preferences,
    status: 'active',
  }
}
