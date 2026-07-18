'use client'

export type SurveyAnswerSnapshot = {
  answer_payload?: Record<string, unknown>
  question: string | number
  question_key: string
  selected_option_keys: Array<{ key: string }>
}

export type AnonymousSurveyStatus = 'in_progress' | 'completed' | 'skipped'

export type AnonymousSurveyDraft = {
  answers: SurveyAnswerSnapshot[]
  feature_scores: Array<{
    confidence_score: number
    negative_score: number
    reason: string
    score: number
    type: string
    value: string
    weight: number
  }>
  locale: 'ko' | 'ja' | 'en'
  match_vector: Record<string, number>
  presented_questions: Array<Record<string, unknown>>
  status: AnonymousSurveyStatus
  survey_id: string | number | null
  survey_key: string
  survey_type: string
  updated_at: string
}

type AnonymousSurveyFeatureMapping = {
  confidence_score?: number | null
  negative_score?: number | null
  reason?: string | null
  score?: number | null
  type?: string | null
  value?: string | null
  weight?: number | null
}

type AnonymousSurveyOption = {
  feature_mappings?: AnonymousSurveyFeatureMapping[] | null
  key?: string | null
}

type AnonymousSurveyQuestion = {
  id?: string | number
  key?: string | null
  options?: AnonymousSurveyOption[] | null
  survey_question_key?: string | null
}

type AnonymousSurveyLike = {
  questions?: AnonymousSurveyQuestion[] | null
}

const STORAGE_PREFIX = 'toku-toku-survey'
export const ANONYMOUS_SURVEY_UPDATED_EVENT = 'toku-toku-survey-updated'

function canUseStorage() {
  return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined'
}

function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function sanitizeKey(value: string) {
  return value.trim().replace(/\s+/g, '_').toLowerCase()
}

function matchesSurveyStoragePrefix(storageKey: string, surveyType: string) {
  const normalizedType = sanitizeKey(surveyType)
  return (
    storageKey === `${STORAGE_PREFIX}:${normalizedType}` ||
    storageKey.startsWith(`${STORAGE_PREFIX}:${normalizedType}:`)
  )
}

function resolveAnonymousSurveyStorageKey(input: {
  surveyId?: string | number | null
  surveyKey?: string | null
  surveyType?: string | null
  type?: string | null
}) {
  const exactKey = getAnonymousSurveyStorageKey(input)
  if (!exactKey || !canUseStorage()) return exactKey

  if (window.sessionStorage.getItem(exactKey)) return exactKey

  const surveyType = cleanText(input.surveyType) || cleanText(input.type)
  if (!surveyType) return exactKey

  for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
    const key = window.sessionStorage.key(index)
    if (!key) continue
    if (matchesSurveyStoragePrefix(key, surveyType)) return key
  }

  return exactKey
}

function emitAnonymousSurveyUpdate() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(ANONYMOUS_SURVEY_UPDATED_EVENT))
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function roundToTwo(value: number) {
  return Math.round(value * 100) / 100
}

function normalizeFeatureKey(type: string, value: string) {
  return `${type}:${value}`.toLowerCase()
}

function toNumber(value: unknown, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function buildAnonymousFeatureSummary(args: {
  survey: AnonymousSurveyLike
  answers: SurveyAnswerSnapshot[]
}) {
  const questionByKey = new Map<string, AnonymousSurveyQuestion>()

  for (const question of args.survey.questions ?? []) {
    const key = cleanText(question.survey_question_key || question.key)
    if (!key) continue
    questionByKey.set(key, question)
  }

  const contributions = new Map<
    string,
    {
      confidenceWeightSum: number
      confidenceWeightTotal: number
      negativeScoreSum: number
      negativeScoreTotal: number
      reason: string
      scoreSum: number
      scoreTotal: number
      type: string
      value: string
      weightSum: number
    }
  >()

  for (const answer of args.answers) {
    const questionKey = cleanText(answer.question_key)
    const question = questionByKey.get(questionKey)
    if (!question) continue

    const selectedKeys = new Set(
      (answer.selected_option_keys ?? [])
        .map((item) => cleanText(item?.key))
        .filter(Boolean),
    )
    if (selectedKeys.size === 0) continue

    for (const option of question.options ?? []) {
      const optionKey = cleanText(option.key)
      if (!optionKey || !selectedKeys.has(optionKey)) continue

      for (const mapping of option.feature_mappings ?? []) {
        const type = cleanText(mapping.type)
        const value = cleanText(mapping.value)
        const score = clamp(toNumber(mapping.score, 0), 0, 10)
        const negativeScore = clamp(toNumber(mapping.negative_score, 0), 0, 10)
        const confidence = clamp(toNumber(mapping.confidence_score, 0.9), 0, 1)
        const weight = clamp(toNumber(mapping.weight, 1), 0, 10)
        const reason = cleanText(mapping.reason)
        if (!type || !value) continue

        const key = normalizeFeatureKey(type, value)
        const current =
          contributions.get(key) ??
          {
            confidenceWeightSum: 0,
            confidenceWeightTotal: 0,
            negativeScoreSum: 0,
            negativeScoreTotal: 0,
            reason: '',
            scoreSum: 0,
            scoreTotal: 0,
            type,
            value,
            weightSum: 0,
          }

        current.confidenceWeightSum += confidence * weight
        current.confidenceWeightTotal += weight
        current.negativeScoreSum += negativeScore * weight
        current.negativeScoreTotal += weight
        current.scoreSum += score * weight
        current.scoreTotal += weight
        current.weightSum += weight
        current.reason = reason || current.reason
        contributions.set(key, current)
      }
    }
  }

  const feature_scores = [...contributions.values()]
    .map((item) => ({
      confidence_score:
        item.confidenceWeightTotal > 0
          ? roundToTwo(
              clamp(item.confidenceWeightSum / item.confidenceWeightTotal, 0, 1),
            )
          : 0,
      negative_score:
        item.negativeScoreTotal > 0
          ? roundToTwo(
              clamp(item.negativeScoreSum / item.negativeScoreTotal, 0, 10),
            )
          : 0,
      reason: item.reason,
      score:
        item.scoreTotal > 0
          ? roundToTwo(clamp(item.scoreSum / item.scoreTotal, 0, 10))
          : 0,
      type: item.type,
      value: item.value,
      weight: roundToTwo(clamp(item.weightSum, 0, 10)),
    }))
    .filter((item) => item.score > 0)
    .sort(
      (left, right) =>
        right.score - left.score || right.confidence_score - left.confidence_score,
    )

  const match_vector: Record<string, number> = {}
  for (const item of feature_scores) {
    match_vector[normalizeFeatureKey(item.type, item.value)] = roundToTwo(
      clamp(item.score / 10, 0, 1),
    )
  }

  return { feature_scores, match_vector }
}

export function getAnonymousSurveyStorageKey(input: {
  surveyId?: string | number | null
  surveyKey?: string | null
  surveyType?: string | null
  type?: string | null
}) {
  const surveyKey =
    cleanText(input.surveyKey) ||
    cleanText(input.surveyType) ||
    cleanText(input.type) ||
    (input.surveyId != null ? String(input.surveyId) : '')

  return surveyKey ? `${STORAGE_PREFIX}:${sanitizeKey(surveyKey)}` : ''
}

export function readAnonymousSurveyDraft(input: {
  surveyId?: string | number | null
  surveyKey?: string | null
  surveyType?: string | null
  type?: string | null
}): AnonymousSurveyDraft | null {
  if (!canUseStorage()) return null

  const storageKey = resolveAnonymousSurveyStorageKey(input)
  if (!storageKey) return null

  try {
    const raw = window.sessionStorage.getItem(storageKey)
    if (!raw) return null

    const parsed = JSON.parse(raw) as Partial<AnonymousSurveyDraft>
    const answers = Array.isArray(parsed.answers) ? parsed.answers : []
    const presentedQuestions = Array.isArray(parsed.presented_questions)
      ? parsed.presented_questions
      : []
    const surveyKey = cleanText(parsed.survey_key)
    const surveyType = cleanText(parsed.survey_type)
    const status = parsed.status

    if (!surveyKey || !surveyType || !status) return null

    return {
      answers,
      feature_scores: Array.isArray(parsed.feature_scores)
        ? (parsed.feature_scores as AnonymousSurveyDraft['feature_scores'])
        : [],
      locale: parsed.locale === 'ko' || parsed.locale === 'ja' || parsed.locale === 'en'
        ? parsed.locale
        : 'ko',
      match_vector: isRecord(parsed.match_vector)
        ? (parsed.match_vector as Record<string, number>)
        : {},
      presented_questions: presentedQuestions,
      status,
      survey_id:
        typeof parsed.survey_id === 'string' || typeof parsed.survey_id === 'number'
          ? parsed.survey_id
          : null,
      survey_key: surveyKey,
      survey_type: surveyType,
      updated_at: cleanText(parsed.updated_at) || new Date().toISOString(),
    }
  } catch {
    return null
  }
}

export function writeAnonymousSurveyDraft(
  input: {
    surveyId?: string | number | null
    surveyKey?: string | null
    surveyType?: string | null
    type?: string | null
  },
  draft: Omit<AnonymousSurveyDraft, 'updated_at'> & { updated_at?: string | null },
) {
  if (!canUseStorage()) return

  const storageKey = resolveAnonymousSurveyStorageKey(input)
  if (!storageKey) return

  const payload: AnonymousSurveyDraft = {
    answers: Array.isArray(draft.answers) ? draft.answers : [],
    feature_scores: Array.isArray(draft.feature_scores) ? draft.feature_scores : [],
    locale: draft.locale,
    match_vector:
      draft.match_vector && typeof draft.match_vector === 'object'
        ? draft.match_vector
        : {},
    presented_questions: Array.isArray(draft.presented_questions)
      ? draft.presented_questions
      : [],
    status: draft.status,
    survey_id:
      typeof draft.survey_id === 'string' || typeof draft.survey_id === 'number'
        ? draft.survey_id
        : null,
    survey_key: cleanText(draft.survey_key),
    survey_type: cleanText(draft.survey_type),
    updated_at: cleanText(draft.updated_at) || new Date().toISOString(),
  }

  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify(payload))
    emitAnonymousSurveyUpdate()
  } catch {
    // Ignore quota or serialization failures and keep the flow usable.
  }
}

export function buildAnonymousSurveyDraft(
  input: {
    surveyId?: string | number | null
    surveyKey?: string | null
    surveyType?: string | null
    type?: string | null
  },
  payload: {
    answers: SurveyAnswerSnapshot[]
    locale: 'ko' | 'ja' | 'en'
    presented_questions: Array<Record<string, unknown>>
    status: AnonymousSurveyStatus
    survey: AnonymousSurveyLike
  },
) {
  const summary = buildAnonymousFeatureSummary({
    survey: payload.survey,
    answers: payload.answers,
  })

  writeAnonymousSurveyDraft(input, {
    answers: payload.answers,
    feature_scores: summary.feature_scores,
    locale: payload.locale,
    match_vector: summary.match_vector,
    presented_questions: payload.presented_questions,
    status: payload.status,
    survey_id: input.surveyId ?? null,
    survey_key:
      cleanText(input.surveyKey) ||
      cleanText(input.surveyType) ||
      (input.surveyId != null ? String(input.surveyId) : ''),
    survey_type: cleanText(input.surveyType) || cleanText(input.type),
    updated_at: new Date().toISOString(),
  })

  return summary
}

export function clearAnonymousSurveyDraft(input: {
  surveyId?: string | number | null
  surveyKey?: string | null
  surveyType?: string | null
  type?: string | null
}) {
  if (!canUseStorage()) return

  const storageKey = getAnonymousSurveyStorageKey(input)
  if (!storageKey) return

  try {
    window.sessionStorage.removeItem(storageKey)
    emitAnonymousSurveyUpdate()
  } catch {
    // Ignore storage cleanup errors.
  }
}
