import {
  isNonEmptyRecord,
  toSurveyKey,
  type FeatureSurveyQuestionUiType,
  type FeatureSurveyResponseStatus,
} from './shared'
import type { PayloadRequest } from 'payload'

type Id = number | string

type LocalizedText = {
  en: string
  ja: string
  ko: string
}

type FeatureMapping = {
  confidence_score: number
  negative_score: number
  reason: string
  score: number
  type: string
  value: string
  weight: number
}

type SurveyDoc = {
  id: Id
  current_active?: boolean | null
  max_display_questions?: number | null
  min_answer_count?: number | null
  min_feature_count?: number | null
  min_feature_type_count?: number | null
  status?: string | null
  survey_key?: string | null
  type?: string | null
  version?: number | null
}

type SurveyQuestionDoc = {
  id: Id
  is_active?: boolean | null
  key?: string | null
  max_select_count?: number | null
  min_select_count?: number | null
  options?: Array<{
    description?: unknown
    feature_mappings?: Array<FeatureMapping | Record<string, unknown>> | null
    key?: string | null
    title?: unknown
  }> | null
  order?: number | null
  priority?: number | null
  question_type?: string | null
  required?: boolean | null
  survey?: Id | SurveyDoc | null
  title?: unknown
}

type ResponseAnswerInput = {
  answer_payload?: unknown
  question?: Id | SurveyQuestionDoc | null
  question_key?: string | null
  selected_option_keys?: Array<{ key?: string | null } | string> | null
}

type ResponseData = {
  answers?: ResponseAnswerInput[] | null
  completed_at?: string | null
  feature_user_sync_status?: string | null
  last_answered_at?: string | null
  locale?: string | null
  presented_questions?: unknown[] | null
  profile?: Id | Record<string, unknown> | null
  skipped_at?: string | null
  source?: string | null
  started_at?: string | null
  status?: FeatureSurveyResponseStatus | null
  survey?: Id | SurveyDoc | null
  survey_key?: string | null
  survey_type?: string | null
  survey_version?: number | null
}

type ResolvedAnswer = {
  answer_payload: unknown
  question: Id
  question_key: string
  question_title: LocalizedText
  question_type: string
  resolved_feature_mappings: FeatureMapping[]
  selected_option_keys: Array<{ key: string }>
  selected_options_snapshot: Array<{
    description: LocalizedText
    feature_mappings: FeatureMapping[]
    key: string
    title: LocalizedText
  }>
}

type PresentedQuestion = {
  is_randomized: boolean
  order: number
  priority: number
  question: Id
  question_key: string
  question_title: LocalizedText
  question_type: string
  required: boolean
}

function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function asId(value: unknown): Id | null {
  if (typeof value === 'string' || typeof value === 'number') {
    return value
  }

  if (isNonEmptyRecord(value)) {
    const id = value.id
    if (typeof id === 'string' || typeof id === 'number') {
      return id
    }
  }

  return null
}

function normalizeLocalizedText(value: unknown): LocalizedText {
  const record = isNonEmptyRecord(value) ? value : {}
  return {
    en: cleanText(record.en),
    ja: cleanText(record.ja),
    ko: cleanText(record.ko),
  }
}

function normalizeFeatureMapping(value: FeatureMapping | Record<string, unknown>) {
  const record = isNonEmptyRecord(value) ? value : {}
  return {
    confidence_score:
      typeof record.confidence_score === 'number'
        ? Math.max(0, Math.min(1, record.confidence_score))
        : 0,
    negative_score:
      typeof record.negative_score === 'number'
        ? Math.max(0, Math.min(10, record.negative_score))
        : 0,
    reason: cleanText(record.reason),
    score:
      typeof record.score === 'number'
        ? Math.max(0, Math.min(10, record.score))
        : 0,
    type: cleanText(record.type),
    value: cleanText(record.value),
    weight:
      typeof record.weight === 'number'
        ? Math.max(0, Math.min(1, record.weight))
        : 1,
  } satisfies FeatureMapping
}

function hasAnswerContent(value: ResponseAnswerInput) {
  const selectedCount = Array.isArray(value.selected_option_keys)
    ? value.selected_option_keys.length
    : 0

  if (selectedCount > 0) {
    return true
  }

  if (isNonEmptyRecord(value.answer_payload)) {
    return Object.keys(value.answer_payload).length > 0
  }

  return Array.isArray(value.answer_payload) && value.answer_payload.length > 0
}

async function loadSurvey(
  req: PayloadRequest,
  value: ResponseData['survey'],
): Promise<SurveyDoc | null> {
  const id = asId(value)
  if (id == null) return null

  return (await req.payload.findByID({
    collection: 'feature_survey_definitions',
    id,
    depth: 0,
  })) as SurveyDoc
}

async function loadQuestion(
  req: PayloadRequest,
  value: ResponseAnswerInput['question'],
): Promise<SurveyQuestionDoc | null> {
  const id = asId(value)
  if (id == null) return null

  return (await req.payload.findByID({
    collection: 'feature_survey_questions',
    id,
    depth: 0,
  })) as SurveyQuestionDoc
}

function pickSelectedOptionKeys(answer: ResponseAnswerInput) {
  return (answer.selected_option_keys ?? [])
    .map((item) => {
      if (typeof item === 'string') {
        return cleanText(item)
      }

      return cleanText(item?.key)
    })
    .filter(Boolean)
}

function ensureQuestionBelongsToSurvey(question: SurveyQuestionDoc, surveyId: Id) {
  return asId(question.survey) === surveyId
}

function assertSelectionCounts(args: {
  question: SurveyQuestionDoc
  selectedOptionKeys: string[]
}) {
  const minSelectCount =
    typeof args.question.min_select_count === 'number'
      ? args.question.min_select_count
      : 0
  const maxSelectCount =
    typeof args.question.max_select_count === 'number'
      ? args.question.max_select_count
      : 0
  const selectedCount = args.selectedOptionKeys.length
  const uiType = cleanText(args.question.question_type) as FeatureSurveyQuestionUiType

  if (selectedCount < minSelectCount) {
    throw new Error(
      `Question "${cleanText(args.question.key)}" requires at least ${minSelectCount} selections.`,
    )
  }

  if (maxSelectCount > 0 && selectedCount > maxSelectCount) {
    throw new Error(
      `Question "${cleanText(args.question.key)}" allows at most ${maxSelectCount} selections.`,
    )
  }

  if (
    (uiType === 'single_choice' || uiType === 'binary_choice' || uiType === 'score_choice') &&
    selectedCount > 1
  ) {
    throw new Error(
      `Question "${cleanText(args.question.key)}" only supports a single selected option.`,
    )
  }
}

function buildPresentedQuestion(
  question: SurveyQuestionDoc,
  isRandomized: boolean,
): PresentedQuestion {
  return {
    is_randomized: isRandomized,
    order: typeof question.order === 'number' ? question.order : 0,
    priority: typeof question.priority === 'number' ? question.priority : 0,
    question: question.id,
    question_key: cleanText(question.key),
    question_title: normalizeLocalizedText(question.title),
    question_type: cleanText(question.question_type),
    required: question.required === true,
  }
}

function buildResolvedAnswer(
  answer: ResponseAnswerInput,
  question: SurveyQuestionDoc,
): ResolvedAnswer {
  const selectedOptionKeys = pickSelectedOptionKeys(answer)

  assertSelectionCounts({
    question,
    selectedOptionKeys,
  })

  const optionMap = new Map(
    (question.options ?? []).map((option) => [cleanText(option.key), option]),
  )

  const selectedOptionsSnapshot = selectedOptionKeys.map((key) => {
    const option = optionMap.get(key)

    if (!option) {
      throw new Error(
        `Question "${cleanText(question.key)}" does not have option "${key}".`,
      )
    }

    const featureMappings = Array.isArray(option.feature_mappings)
      ? option.feature_mappings.map(normalizeFeatureMapping)
      : []

    return {
      description: normalizeLocalizedText(option.description),
      feature_mappings: featureMappings,
      key,
      title: normalizeLocalizedText(option.title),
    }
  })

  return {
    answer_payload: answer.answer_payload ?? {},
    question: question.id,
    question_key: cleanText(question.key),
    question_title: normalizeLocalizedText(question.title),
    question_type: cleanText(question.question_type),
    resolved_feature_mappings: selectedOptionsSnapshot.flatMap(
      (option) => option.feature_mappings,
    ),
    selected_option_keys: selectedOptionKeys.map((key) => ({ key })),
    selected_options_snapshot: selectedOptionsSnapshot,
  }
}

function summarizeMappings(mappings: FeatureMapping[]) {
  const featureTypes = new Set(mappings.map((item) => item.type).filter(Boolean))
  return {
    generated_feature_count: mappings.length,
    generated_feature_type_count: featureTypes.size,
  }
}

export async function prepareFeatureSurveyResponseData(
  req: PayloadRequest,
  data: ResponseData,
  originalDoc?: Partial<ResponseData>,
): Promise<ResponseData & {
  answers: ResolvedAnswer[]
  generated_feature_count: number
  generated_feature_type_count: number
  last_answered_at: string | null
  presented_question_count: number
  presented_questions: PresentedQuestion[]
  responded_question_count: number
  resolved_feature_mappings: FeatureMapping[]
  survey_key: string
  survey_type: string
  survey_version: number
}> {
  const mergedData = {
    ...(originalDoc ?? {}),
    ...(data ?? {}),
  } as ResponseData
  const survey = await loadSurvey(req, mergedData.survey)

  if (!survey) {
    throw new Error('A valid feature survey is required.')
  }

  const surveyId = survey.id
  const surveyType = cleanText(survey.type)
  const surveyVersion =
    typeof survey.version === 'number' && Number.isFinite(survey.version)
      ? Math.trunc(survey.version)
      : 1
  const surveyKey = toSurveyKey(surveyType, surveyVersion)

  const answersInput = Array.isArray(mergedData.answers) ? mergedData.answers : []
  const resolvedAnswers: ResolvedAnswer[] = []
  const presentedQuestionMap = new Map<string, PresentedQuestion>()

  for (const answer of answersInput) {
    const question = await loadQuestion(req, answer.question)

    if (!question) {
      throw new Error('Each answer must reference a valid survey question.')
    }

    if (!ensureQuestionBelongsToSurvey(question, surveyId)) {
      throw new Error(
        `Question "${cleanText(question.key)}" does not belong to survey "${surveyKey}".`,
      )
    }

    if (question.is_active === false) {
      throw new Error(
        `Question "${cleanText(question.key)}" is inactive and cannot accept responses.`,
      )
    }

    const resolvedAnswer = buildResolvedAnswer(answer, question)
    resolvedAnswers.push(resolvedAnswer)

    presentedQuestionMap.set(
      resolvedAnswer.question_key,
      buildPresentedQuestion(question, false),
    )
  }

  const resolvedMappings = resolvedAnswers.flatMap(
    (answer) => answer.resolved_feature_mappings,
  )
  const mappingSummary = summarizeMappings(resolvedMappings)
  const originalStatus = cleanText(originalDoc?.status) as
    | FeatureSurveyResponseStatus
    | ''
  const explicitSyncStatus = cleanText(mergedData.feature_user_sync_status)
  const isFinalSyncStatus =
    explicitSyncStatus === 'applied' || explicitSyncStatus === 'failed'
  const providedPresentedQuestions = Array.isArray(mergedData.presented_questions)
    ? mergedData.presented_questions
    : []
  const respondedQuestionCount = resolvedAnswers.filter((answer, index) =>
    hasAnswerContent(answersInput[index] ?? {}),
  ).length
  const presentedQuestions =
    providedPresentedQuestions.length > 0
      ? (providedPresentedQuestions as PresentedQuestion[])
      : [...presentedQuestionMap.values()].sort(
          (left, right) =>
            left.order - right.order || right.priority - left.priority,
        )
  const status = (mergedData.status ?? 'in_progress') as FeatureSurveyResponseStatus
  const minAnswerCount =
    typeof survey.min_answer_count === 'number' ? survey.min_answer_count : 3
  const minFeatureCount =
    typeof survey.min_feature_count === 'number' ? survey.min_feature_count : 3
  const minFeatureTypeCount =
    typeof survey.min_feature_type_count === 'number'
      ? survey.min_feature_type_count
      : 3

  if (
    status === 'completed' &&
    (respondedQuestionCount < minAnswerCount ||
      mappingSummary.generated_feature_count < minFeatureCount ||
      mappingSummary.generated_feature_type_count < minFeatureTypeCount)
  ) {
    throw new Error(
      `Survey completion requires at least ${minAnswerCount} answered questions, ${minFeatureCount} generated features, and ${minFeatureTypeCount} distinct feature types.`,
    )
  }

  const now = new Date().toISOString()
  const shouldQueueSync =
    !isFinalSyncStatus &&
    status !== 'skipped' &&
    mappingSummary.generated_feature_count > 0 &&
    originalStatus !== 'completed'
  const nextSyncStatus = shouldQueueSync
    ? 'pending'
    : explicitSyncStatus || cleanText(originalDoc?.feature_user_sync_status) || 'idle'

  return {
    ...data,
    answers: resolvedAnswers,
    completed_at:
      status === 'completed'
        ? cleanText(mergedData.completed_at) || now
        : cleanText(mergedData.completed_at) || null,
    feature_user_sync_status: nextSyncStatus,
    generated_feature_count: mappingSummary.generated_feature_count,
    generated_feature_type_count: mappingSummary.generated_feature_type_count,
    last_answered_at: resolvedAnswers.length > 0 ? now : null,
    presented_question_count: presentedQuestions.length,
    presented_questions: presentedQuestions,
    responded_question_count: status === 'skipped' ? 0 : respondedQuestionCount,
    resolved_feature_mappings: resolvedMappings,
    skipped_at:
      status === 'skipped'
        ? cleanText(mergedData.skipped_at) || now
        : cleanText(mergedData.skipped_at) || null,
    started_at: cleanText(mergedData.started_at) || now,
    survey_key: surveyKey,
    survey_type: surveyType,
    survey_version: surveyVersion,
  }
}
