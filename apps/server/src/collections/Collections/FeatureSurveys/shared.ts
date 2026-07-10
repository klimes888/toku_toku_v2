import {
  FEATURE_TAG_VALUES,
  type FeatureTagType,
} from '@/components/Admin/FeatureTagValueField/options'
import type { Field } from 'payload'

export const FEATURE_SURVEY_TYPE_OPTIONS = [
  { label: 'Onboarding Preference', value: 'onboarding_preference' },
  { label: 'Supplemental Preference', value: 'supplemental_preference' },
  { label: 'Post Visit Evaluation', value: 'post_visit_evaluation' },
  { label: 'Recommendation Feedback', value: 'recommendation_feedback' },
] as const

export const FEATURE_SURVEY_STATUS_OPTIONS = [
  { label: 'Draft', value: 'draft' },
  { label: 'Published', value: 'published' },
  { label: 'Ended', value: 'ended' },
  { label: 'Archived', value: 'archived' },
] as const

export const FEATURE_SURVEY_QUESTION_UI_TYPE_OPTIONS = [
  { label: 'Single Choice', value: 'single_choice' },
  { label: 'Multiple Choice', value: 'multiple_choice' },
  { label: 'Binary Choice', value: 'binary_choice' },
  { label: 'Score Choice', value: 'score_choice' },
  { label: 'Ranking Choice', value: 'ranking_choice' },
] as const

export const FEATURE_SURVEY_SELECTION_MODE_OPTIONS = [
  { label: 'Fixed', value: 'fixed' },
  { label: 'Random', value: 'random' },
] as const

export const FEATURE_SURVEY_REEXPOSURE_POLICY_OPTIONS = [
  { label: 'Once', value: 'once' },
  { label: 'Until Completed', value: 'until_completed' },
  { label: 'After Days', value: 'after_days' },
  { label: 'Always', value: 'always' },
  { label: 'Manual', value: 'manual' },
] as const

export const FEATURE_SURVEY_RESPONSE_STATUS_OPTIONS = [
  { label: 'In Progress', value: 'in_progress' },
  { label: 'Completed', value: 'completed' },
  { label: 'Skipped', value: 'skipped' },
] as const

export const FEATURE_SURVEY_RESPONSE_SOURCE_OPTIONS = [
  { label: 'Signup', value: 'signup' },
  { label: 'Onboarding Gate', value: 'onboarding_gate' },
  { label: 'Preference Prompt', value: 'preference_prompt' },
  { label: 'Profile Edit', value: 'profile_edit' },
  { label: 'Post Visit', value: 'post_visit' },
  { label: 'Recommendation Feedback', value: 'recommendation_feedback' },
  { label: 'Admin', value: 'admin' },
  { label: 'System', value: 'system' },
] as const

export const FEATURE_SURVEY_SYNC_STATUS_OPTIONS = [
  { label: 'Idle', value: 'idle' },
  { label: 'Pending', value: 'pending' },
  { label: 'Applied', value: 'applied' },
  { label: 'Failed', value: 'failed' },
] as const

export const FEATURE_SURVEY_LOCALE_OPTIONS = [
  { label: 'Korean', value: 'ko' },
  { label: 'Japanese', value: 'ja' },
  { label: 'English', value: 'en' },
] as const

export const FEATURE_TYPE_OPTIONS = (
  Object.keys(FEATURE_TAG_VALUES) as FeatureTagType[]
).map((value) => ({
  label: value,
  value,
}))

export type FeatureSurveyType =
  (typeof FEATURE_SURVEY_TYPE_OPTIONS)[number]['value']
export type FeatureSurveyStatus =
  (typeof FEATURE_SURVEY_STATUS_OPTIONS)[number]['value']
export type FeatureSurveyQuestionUiType =
  (typeof FEATURE_SURVEY_QUESTION_UI_TYPE_OPTIONS)[number]['value']
export type FeatureSurveyResponseStatus =
  (typeof FEATURE_SURVEY_RESPONSE_STATUS_OPTIONS)[number]['value']
export type FeatureSurveyResponseSource =
  (typeof FEATURE_SURVEY_RESPONSE_SOURCE_OPTIONS)[number]['value']

export function createLocalizedJsonField(args: {
  description?: string
  label?: string
  name: string
  required?: boolean
}): Field {
  return {
    name: args.name,
    label: args.label,
    type: 'json',
    required: args.required,
    defaultValue: {
      en: '',
      ja: '',
      ko: '',
    },
    admin: {
      description: args.description,
    },
  }
}

export function isValidFeatureTagValue(
  type: unknown,
  value: unknown,
): value is string {
  if (typeof type !== 'string' || typeof value !== 'string') {
    return false
  }

  if (!(type in FEATURE_TAG_VALUES)) {
    return false
  }

  return (FEATURE_TAG_VALUES[type as FeatureTagType] as readonly string[]).includes(
    value,
  )
}

export function validateFeatureMappingValue(
  value: unknown,
  args: { siblingData?: { type?: unknown } },
) {
  const type = args.siblingData?.type
  const normalizedValue = typeof value === 'string' ? value : ''

  if (typeof type !== 'string' || !(type in FEATURE_TAG_VALUES)) {
    return 'type을 먼저 선택해주세요.'
  }

  const allowedValues = FEATURE_TAG_VALUES[type as FeatureTagType] as readonly string[]

  if (!allowedValues.includes(normalizedValue)) {
    return `${type} value는 다음 값 중 하나여야 합니다: ${allowedValues.join(', ')}`
  }

  return true
}

export function buildFeatureMappingFields(): Field[] {
  return [
    {
      name: 'type',
      type: 'select',
      required: true,
      options: FEATURE_TYPE_OPTIONS,
    },
    {
      name: 'value',
      type: 'text',
      required: true,
      validate: validateFeatureMappingValue,
      admin: {
        components: {
          Field: '@/components/Admin/FeatureTagValueField#default',
        },
        description: '선택한 type에 맞는 value만 표시됩니다.',
      },
    },
    {
      name: 'score',
      type: 'number',
      min: 0,
      max: 10,
      defaultValue: 0,
      required: true,
    },
    {
      name: 'negative_score',
      type: 'number',
      min: 0,
      max: 10,
      defaultValue: 0,
    },
    {
      name: 'confidence_score',
      type: 'number',
      min: 0,
      max: 1,
      defaultValue: 0.9,
    },
    {
      name: 'weight',
      type: 'number',
      min: 0,
      max: 1,
      defaultValue: 1,
    },
    {
      name: 'reason',
      type: 'text',
      maxLength: 300,
    },
  ]
}

export function toSurveyKey(type: unknown, version: unknown) {
  const normalizedType = typeof type === 'string' ? type.trim() : ''
  const normalizedVersion =
    typeof version === 'number' && Number.isFinite(version)
      ? Math.trunc(version)
      : null

  if (!normalizedType || normalizedVersion == null || normalizedVersion < 1) {
    return ''
  }

  return `${normalizedType}:v${normalizedVersion}`
}

export function isNonEmptyRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

