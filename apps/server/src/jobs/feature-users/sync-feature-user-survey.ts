import type { PayloadRequest } from 'payload'

import { calculateFeatureUserSurvey } from './calculate-feature-user-survey'
import { buildMatchVectorFromFeatureScores } from './feature-vector'
import type { FeatureSurveyResponse, Profile } from '@/payload-types'

type Id = number | string

type FeatureUserSurveyDoc = {
  id?: Id
  profile?: Id | Profile | null
  answers?: unknown[] | null
  generated_feature_count?: number | null
  generated_feature_type_count?: number | null
  presented_question_count?: number | null
  presented_questions?: unknown[] | null
  resolved_feature_mappings?: unknown[] | null
  responded_question_count?: number | null
  survey?: unknown
  survey_key?: string | null
  survey_response?: unknown
  survey_response_locale?: string | null
  survey_response_source?: string | null
  survey_response_status?: string | null
  survey_type?: string | null
  survey_version?: number | null
}

async function findFeatureUserSurveyByProfile(
  req: PayloadRequest,
  profileId: Id,
): Promise<FeatureUserSurveyDoc | null> {
  const payload = req.payload as any
  const result = await payload.find({
    collection: 'feature_user_surveys',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      profile: {
        equals: profileId,
      },
    },
  })

  return (result.docs[0] as FeatureUserSurveyDoc | undefined) ?? null
}

export async function syncFeatureUserSurveyForProfile(args: {
  profile: Profile
  response?: FeatureSurveyResponse | null
  req: PayloadRequest
}) {
  const { profile, response = null, req } = args
  const profileId = profile.id

  const existing = await findFeatureUserSurveyByProfile(req, profileId)
  const result = await calculateFeatureUserSurvey({ profile, req })

  if (!result.should_update) {
    return { ...result, feature_user_survey_id: existing?.id ?? null }
  }

  const matchVector =
    Object.keys(result.match_vector ?? {}).length > 0
      ? result.match_vector
      : buildMatchVectorFromFeatureScores(result.feature_scores ?? [])

  const featureUserSurveyData = {
    profile: profile.id,
    survey_response: response?.id ?? existing?.survey_response ?? profile.id,
    survey: response?.survey ?? existing?.survey ?? null,
    survey_type: response?.survey_type ?? existing?.survey_type ?? '',
    survey_version: response?.survey_version ?? existing?.survey_version ?? 0,
    survey_key: response?.survey_key ?? existing?.survey_key ?? '',
    survey_response_status:
      response?.status ?? existing?.survey_response_status ?? 'in_progress',
    survey_response_source:
      response?.source ?? existing?.survey_response_source ?? 'system',
    survey_response_locale:
      response?.locale ?? existing?.survey_response_locale ?? 'ko',
    presented_questions:
      response?.presented_questions ?? existing?.presented_questions ?? [],
    answers: response?.answers ?? existing?.answers ?? [],
    resolved_feature_mappings:
      response?.resolved_feature_mappings ??
      existing?.resolved_feature_mappings ??
      [],
    responded_question_count:
      response?.responded_question_count ?? existing?.responded_question_count ?? 0,
    presented_question_count:
      response?.presented_question_count ?? existing?.presented_question_count ?? 0,
    generated_feature_count:
      response?.generated_feature_count ?? existing?.generated_feature_count ?? 0,
    generated_feature_type_count:
      response?.generated_feature_type_count ??
      existing?.generated_feature_type_count ??
      0,
    status: result.status,
    preference_completeness: result.preference_completeness,
    confidence_score: result.confidence_score,
    feature_scores: result.feature_scores,
    match_vector: matchVector,
    summary: result.summary,
    strong_preferences: result.strong_preferences,
    weak_preferences: result.weak_preferences.map(
      ({ reason, type, value }) => ({
        reason,
        type,
        value,
      }),
    ),
    survey_response_count: result.survey_response_count,
    survey_type_count: result.survey_type_count,
    latest_survey_response_at: result.latest_survey_response_at,
    last_calculated_at: result.last_calculated_at,
  } as const

  let featureUserSurveyId: Id | null = null
  const payload = req.payload as any

  if (existing?.id != null) {
    const updated = await payload.update({
      id: existing.id,
      collection: 'feature_user_surveys',
      data: featureUserSurveyData as never,
      depth: 0,
      overrideAccess: true,
    })
    featureUserSurveyId = updated.id
  } else {
    const created = await payload.create({
      collection: 'feature_user_surveys',
      data: featureUserSurveyData as never,
      depth: 0,
      overrideAccess: true,
    })
    featureUserSurveyId = created.id
  }

  return {
    ...result,
    feature_user_survey_id: featureUserSurveyId,
  }
}
