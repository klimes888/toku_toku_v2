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
  locale: 'ko' | 'ja' | 'en'
  presented_questions: Array<Record<string, unknown>>
  status: AnonymousSurveyStatus
  survey_id: string | number | null
  survey_key: string
  survey_type: string
  updated_at: string
}

const STORAGE_PREFIX = 'toku-toku-survey'

function canUseStorage() {
  return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined'
}

function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function sanitizeKey(value: string) {
  return value.trim().replace(/\s+/g, '_').toLowerCase()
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

  const storageKey = getAnonymousSurveyStorageKey(input)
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
      locale: parsed.locale === 'ko' || parsed.locale === 'ja' || parsed.locale === 'en'
        ? parsed.locale
        : 'ko',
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

  const storageKey = getAnonymousSurveyStorageKey(input)
  if (!storageKey) return

  const payload: AnonymousSurveyDraft = {
    answers: Array.isArray(draft.answers) ? draft.answers : [],
    locale: draft.locale,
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
  } catch {
    // Ignore quota or serialization failures and keep the flow usable.
  }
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
  } catch {
    // Ignore storage cleanup errors.
  }
}
