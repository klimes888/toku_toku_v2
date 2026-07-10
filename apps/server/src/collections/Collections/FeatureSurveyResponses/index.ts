import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'
import {
  buildFeatureMappingFields,
  createLocalizedJsonField,
  FEATURE_SURVEY_LOCALE_OPTIONS,
  FEATURE_SURVEY_RESPONSE_SOURCE_OPTIONS,
  FEATURE_SURVEY_RESPONSE_STATUS_OPTIONS,
  FEATURE_SURVEY_SYNC_STATUS_OPTIONS,
} from '../FeatureSurveys/shared'
import { prepareFeatureSurveyResponseData } from '../FeatureSurveys/response-service'

export const FeatureSurveyResponses: ExtendCollectType = {
  slug: 'feature_survey_responses',
  tenantWrapper: 'exclude',
  labels: COLLECTION_LABELS.feature_survey_responses,
  admin: {
    useAsTitle: 'survey_key',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: [
      'profile',
      'survey_key',
      'status',
      'responded_question_count',
      'generated_feature_count',
      'generated_feature_type_count',
      'feature_user_sync_status',
      'updatedAt',
    ],
  },
  hooks: {
    beforeChange: [
      async ({ data, req }) => {
        if (!data) return data
        return prepareFeatureSurveyResponseData(req, data)
      },
    ],
  },
  fields: [
    {
      name: 'profile',
      type: 'relationship',
      relationTo: 'profiles',
      required: true,
      index: true,
    },
    {
      name: 'survey',
      type: 'relationship',
      relationTo: 'feature_survey_definitions',
      required: true,
      index: true,
    },
    {
      name: 'survey_type',
      type: 'text',
      required: true,
      index: true,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'survey_version',
      type: 'number',
      required: true,
      index: true,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'survey_key',
      type: 'text',
      required: true,
      index: true,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'in_progress',
      options: [...FEATURE_SURVEY_RESPONSE_STATUS_OPTIONS],
      index: true,
    },
    {
      name: 'source',
      type: 'select',
      required: true,
      defaultValue: 'system',
      options: [...FEATURE_SURVEY_RESPONSE_SOURCE_OPTIONS],
    },
    {
      name: 'locale',
      type: 'select',
      required: true,
      defaultValue: 'ko',
      options: [...FEATURE_SURVEY_LOCALE_OPTIONS],
    },
    {
      name: 'presented_questions',
      dbName: 'shown_qs',
      type: 'array',
      admin: {
        readOnly: true,
      },
      fields: [
        {
          name: 'question',
          type: 'relationship',
          relationTo: 'feature_survey_questions',
          required: true,
        },
        {
          name: 'question_key',
          type: 'text',
          required: true,
        },
        createLocalizedJsonField({
          name: 'question_title',
          label: 'Question Title',
          required: true,
        }),
        {
          name: 'question_type',
          type: 'text',
          required: true,
        },
        {
          name: 'required',
          type: 'checkbox',
          defaultValue: false,
        },
        {
          name: 'is_randomized',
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
      ],
    },
    {
      name: 'answers',
      dbName: 'ans',
      type: 'array',
      fields: [
        {
          name: 'question',
          type: 'relationship',
          relationTo: 'feature_survey_questions',
          required: true,
        },
        {
          name: 'question_key',
          type: 'text',
          admin: {
            readOnly: true,
          },
        },
        createLocalizedJsonField({
          name: 'question_title',
          label: 'Question Title',
        }),
        {
          name: 'question_type',
          type: 'text',
          admin: {
            readOnly: true,
          },
        },
        {
          name: 'selected_option_keys',
          dbName: 'opt_keys',
          type: 'array',
          minRows: 0,
          fields: [
            {
              name: 'key',
              type: 'text',
              required: true,
            },
          ],
        },
        {
          name: 'selected_options_snapshot',
          type: 'json',
          defaultValue: [],
          admin: {
            readOnly: true,
          },
        },
        {
          name: 'answer_payload',
          type: 'json',
          defaultValue: {},
        },
        {
          name: 'resolved_feature_mappings',
          dbName: 'maps',
          type: 'array',
          admin: {
            readOnly: true,
          },
          fields: buildFeatureMappingFields(),
        },
      ],
    },
    {
      name: 'resolved_feature_mappings',
      dbName: 'maps_total',
      type: 'array',
      admin: {
        readOnly: true,
        description: '응답 당시 계산된 전체 feature mapping 스냅샷입니다.',
      },
      fields: buildFeatureMappingFields(),
    },
    {
      name: 'responded_question_count',
      type: 'number',
      defaultValue: 0,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'presented_question_count',
      type: 'number',
      defaultValue: 0,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'generated_feature_count',
      type: 'number',
      defaultValue: 0,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'generated_feature_type_count',
      type: 'number',
      defaultValue: 0,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'feature_user_sync_status',
      type: 'select',
      required: true,
      defaultValue: 'idle',
      options: [...FEATURE_SURVEY_SYNC_STATUS_OPTIONS],
      index: true,
    },
    {
      name: 'started_at',
      type: 'date',
    },
    {
      name: 'last_answered_at',
      type: 'date',
    },
    {
      name: 'completed_at',
      type: 'date',
    },
    {
      name: 'skipped_at',
      type: 'date',
    },
  ],
  indexes: [
    {
      fields: ['profile', 'survey', 'status'],
    },
    {
      fields: ['profile', 'survey_type', 'survey_version'],
    },
    {
      fields: ['feature_user_sync_status', 'updatedAt'],
    },
  ],
}
