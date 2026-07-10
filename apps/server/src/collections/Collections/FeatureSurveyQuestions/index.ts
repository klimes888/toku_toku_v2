import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'
import {
  buildFeatureMappingFields,
  createLocalizedJsonField,
  FEATURE_SURVEY_QUESTION_UI_TYPE_OPTIONS,
} from '../FeatureSurveys/shared'

function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

export const FeatureSurveyQuestions: ExtendCollectType = {
  slug: 'feature_survey_questions',
  tenantWrapper: 'exclude',
  labels: COLLECTION_LABELS.feature_survey_questions,
  admin: {
    useAsTitle: 'survey_question_key',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: [
      'survey_question_key',
      'survey',
      'question_type',
      'required',
      'priority',
      'order',
      'is_active',
    ],
  },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (!data) return data

        const nextData = { ...data }
        const questionKey = cleanText(nextData.key)
        const surveyId =
          typeof nextData.survey === 'string' || typeof nextData.survey === 'number'
            ? String(nextData.survey)
            : cleanText(nextData.survey?.id)

        nextData.survey_question_key =
          surveyId && questionKey ? `${surveyId}:${questionKey}` : questionKey

        const minSelectCount =
          typeof nextData.min_select_count === 'number'
            ? nextData.min_select_count
            : 0
        const maxSelectCount =
          typeof nextData.max_select_count === 'number'
            ? nextData.max_select_count
            : 0

        if (maxSelectCount > 0 && minSelectCount > maxSelectCount) {
          throw new Error('min_select_count는 max_select_count보다 클 수 없습니다.')
        }

        const questionType = cleanText(nextData.question_type)
        if (
          (questionType === 'single_choice' ||
            questionType === 'binary_choice' ||
            questionType === 'score_choice') &&
          maxSelectCount > 1
        ) {
          throw new Error(
            `${questionType} 문항은 max_select_count를 1 이하로 설정해야 합니다.`,
          )
        }

        const optionKeys = new Set<string>()
        const options = Array.isArray(nextData.options) ? nextData.options : []

        for (const option of options) {
          const optionKey = cleanText(option?.key)

          if (!optionKey) {
            throw new Error('각 선택지는 key가 필요합니다.')
          }

          if (optionKeys.has(optionKey)) {
            throw new Error(`중복된 선택지 key가 있습니다: ${optionKey}`)
          }

          optionKeys.add(optionKey)

          const mappings = Array.isArray(option?.feature_mappings)
            ? option.feature_mappings
            : []

          if (mappings.length === 0) {
            throw new Error(
              `선택지 "${optionKey}"는 최소 1개의 feature mapping이 필요합니다.`,
            )
          }
        }

        return nextData
      },
    ],
  },
  fields: [
    {
      name: 'survey',
      type: 'relationship',
      relationTo: 'feature_survey_definitions',
      required: true,
      index: true,
    },
    {
      name: 'key',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'survey_question_key',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: {
        readOnly: true,
        description: 'survey + key 조합으로 생성되는 식별 키입니다.',
      },
    },
    createLocalizedJsonField({
      name: 'title',
      label: 'Title',
      required: true,
    }),
    createLocalizedJsonField({
      name: 'description',
      label: 'Description',
    }),
    {
      name: 'question_type',
      type: 'select',
      required: true,
      options: [...FEATURE_SURVEY_QUESTION_UI_TYPE_OPTIONS],
    },
    {
      name: 'required',
      type: 'checkbox',
      defaultValue: false,
    },
    {
      name: 'is_random_candidate',
      type: 'checkbox',
      defaultValue: false,
    },
    {
      name: 'priority',
      type: 'number',
      defaultValue: 0,
    },
    {
      name: 'order',
      type: 'number',
      defaultValue: 0,
    },
    {
      name: 'min_select_count',
      type: 'number',
      min: 0,
      defaultValue: 1,
    },
    {
      name: 'max_select_count',
      type: 'number',
      min: 0,
      defaultValue: 1,
      admin: {
        description: '0이면 별도 상한 없음으로 해석합니다.',
      },
    },
    {
      name: 'is_active',
      type: 'checkbox',
      defaultValue: true,
      index: true,
    },
    {
      name: 'options',
      type: 'array',
      minRows: 1,
      required: true,
      fields: [
        {
          name: 'key',
          type: 'text',
          required: true,
        },
        createLocalizedJsonField({
          name: 'title',
          label: 'Title',
          required: true,
        }),
        createLocalizedJsonField({
          name: 'description',
          label: 'Description',
        }),
        {
          name: 'is_active',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          name: 'order',
          type: 'number',
          defaultValue: 0,
        },
        {
          name: 'feature_mappings',
          type: 'array',
          minRows: 1,
          required: true,
          fields: buildFeatureMappingFields(),
        },
      ],
    },
  ],
  indexes: [
    {
      fields: ['survey', 'key'],
      unique: true,
    },
    {
      fields: ['survey', 'is_active', 'priority', 'order'],
    },
  ],
}
