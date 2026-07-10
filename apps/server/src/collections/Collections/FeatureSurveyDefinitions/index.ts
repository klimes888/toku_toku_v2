import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'
import {
  createLocalizedJsonField,
  FEATURE_SURVEY_REEXPOSURE_POLICY_OPTIONS,
  FEATURE_SURVEY_SELECTION_MODE_OPTIONS,
  FEATURE_SURVEY_STATUS_OPTIONS,
  FEATURE_SURVEY_TYPE_OPTIONS,
  toSurveyKey,
} from '../FeatureSurveys/shared'

export const FeatureSurveyDefinitions: ExtendCollectType = {
  slug: 'feature_survey_definitions',
  tenantWrapper: 'exclude',
  labels: COLLECTION_LABELS.feature_survey_definitions,
  admin: {
    useAsTitle: 'survey_key',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: [
      'survey_key',
      'type',
      'version',
      'status',
      'current_active',
      'max_display_questions',
    ],
  },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (!data) return data

        const nextData = { ...data }
        nextData.survey_key = toSurveyKey(nextData.type, nextData.version)

        if (nextData.current_active && nextData.status !== 'published') {
          throw new Error(
            'current_active는 published 상태에서만 사용할 수 있습니다.',
          )
        }

        if (
          nextData.reexposure_policy !== 'after_days' &&
          typeof nextData.reexpose_after_days === 'number'
        ) {
          nextData.reexpose_after_days = null
        }

        return nextData
      },
    ],
  },
  fields: [
    {
      name: 'survey_key',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: {
        readOnly: true,
        description: 'type + version 조합으로 생성되는 식별 키입니다.',
      },
    },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [...FEATURE_SURVEY_TYPE_OPTIONS],
      index: true,
    },
    {
      name: 'version',
      type: 'number',
      required: true,
      min: 1,
      defaultValue: 1,
      index: true,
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
      name: 'estimated_minutes',
      type: 'number',
      min: 1,
      defaultValue: 1,
      admin: {
        description: '사용자에게 안내할 예상 응답 시간(분)입니다.',
      },
    },
    {
      name: 'show_progress',
      type: 'checkbox',
      defaultValue: true,
    },
    createLocalizedJsonField({
      name: 'completion_title',
      label: 'Completion Title',
    }),
    createLocalizedJsonField({
      name: 'completion_description',
      label: 'Completion Description',
    }),
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [...FEATURE_SURVEY_STATUS_OPTIONS],
      index: true,
    },
    {
      name: 'current_active',
      type: 'checkbox',
      defaultValue: false,
      index: true,
    },
    {
      name: 'min_answer_count',
      type: 'number',
      required: true,
      min: 1,
      defaultValue: 3,
    },
    {
      name: 'min_feature_count',
      type: 'number',
      required: true,
      min: 1,
      defaultValue: 3,
    },
    {
      name: 'min_feature_type_count',
      type: 'number',
      required: true,
      min: 1,
      defaultValue: 3,
    },
    {
      name: 'question_selection_mode',
      type: 'select',
      required: true,
      defaultValue: 'fixed',
      options: [...FEATURE_SURVEY_SELECTION_MODE_OPTIONS],
    },
    {
      name: 'max_display_questions',
      type: 'number',
      min: 1,
      defaultValue: 6,
      admin: {
        description: '랜덤 노출 시 최대로 노출할 문항 수입니다.',
      },
    },
    {
      name: 'allow_skip',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'allow_resume',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'reexposure_policy',
      type: 'select',
      required: true,
      defaultValue: 'once',
      options: [...FEATURE_SURVEY_REEXPOSURE_POLICY_OPTIONS],
    },
    {
      name: 'reexpose_after_days',
      type: 'number',
      min: 1,
      admin: {
        condition: (_, siblingData) =>
          siblingData?.reexposure_policy === 'after_days',
      },
    },
    {
      name: 'exposure_notes',
      type: 'textarea',
    },
  ],
  indexes: [
    {
      fields: ['type', 'version'],
      unique: true,
    },
    {
      fields: ['type', 'status', 'current_active'],
    },
  ],
}
