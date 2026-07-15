import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'
import {
  FEATURE_TYPE_OPTIONS,
  validateFeatureMappingValue,
} from '@/collections/Collections/Surveys/utils/shared'

const FEATURE_SURVEY_RESPONSE_STATUS_OPTIONS = [
  { label: 'In Progress', value: 'in_progress' },
  { label: 'Completed', value: 'completed' },
  { label: 'Skipped', value: 'skipped' },
] as const

const FEATURE_SURVEY_RESPONSE_SOURCE_OPTIONS = [
  { label: 'Signup', value: 'signup' },
  { label: 'Onboarding Gate', value: 'onboarding_gate' },
  { label: 'Preference Prompt', value: 'preference_prompt' },
  { label: 'Profile Edit', value: 'profile_edit' },
  { label: 'Post Visit', value: 'post_visit' },
  { label: 'Recommendation Feedback', value: 'recommendation_feedback' },
  { label: 'Admin', value: 'admin' },
  { label: 'System', value: 'system' },
] as const

const FEATURE_SURVEY_LOCALE_OPTIONS = [
  { label: 'Korean', value: 'ko' },
  { label: 'Japanese', value: 'ja' },
  { label: 'English', value: 'en' },
] as const

export const FeatureUserSurveys: ExtendCollectType = {
  slug: 'feature_user_surveys',
  tenantWrapper: 'exclude',
  labels: COLLECTION_LABELS.feature_user_surveys,
  admin: {
    useAsTitle: 'profile',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: [
      'profile',
      'status',
      'survey_response_count',
      'survey_type_count',
      'confidence_score',
      'last_calculated_at',
    ],
  },
  fields: [
    {
      name: 'profile',
      type: 'relationship',
      relationTo: 'profiles',
      required: true,
      unique: true,
      index: true,
      admin: {
        description: '설문 기반 취향 프로필의 대상 유저입니다.',
      },
    },
    {
      name: 'survey_response',
      type: 'relationship',
      relationTo: 'feature_survey_responses',
      required: true,
      unique: true,
      index: true,
      admin: {
        description: '이 설문 프로필의 원본 응답입니다.',
      },
    },
    {
      name: 'survey',
      type: 'relationship',
      relationTo: 'feature_survey_definitions',
      required: true,
      index: true,
      admin: {
        description: '응답 시점에 사용된 설문 정의입니다.',
      },
    },
    {
      name: 'survey_type',
      type: 'text',
      required: true,
      index: true,
      admin: {
        readOnly: true,
        description: '응답 당시의 설문 타입 스냅샷입니다.',
      },
    },
    {
      name: 'survey_version',
      type: 'number',
      required: true,
      index: true,
      admin: {
        readOnly: true,
        description: '응답 당시의 설문 버전 스냅샷입니다.',
      },
    },
    {
      name: 'survey_key',
      type: 'text',
      required: true,
      index: true,
      admin: {
        readOnly: true,
        description: 'type + version 식별자 스냅샷입니다.',
      },
    },
    {
      name: 'survey_response_status',
      type: 'select',
      required: true,
      options: [...FEATURE_SURVEY_RESPONSE_STATUS_OPTIONS],
      admin: {
        description: '원본 설문 응답 상태입니다.',
      },
    },
    {
      name: 'survey_response_source',
      type: 'select',
      required: true,
      options: [...FEATURE_SURVEY_RESPONSE_SOURCE_OPTIONS],
      admin: {
        description: '원본 설문 응답이 시작된 경로입니다.',
      },
    },
    {
      name: 'survey_response_locale',
      type: 'select',
      required: true,
      options: [...FEATURE_SURVEY_LOCALE_OPTIONS],
      admin: {
        description: '원본 설문 응답에 사용된 로케일입니다.',
      },
    },
    {
      name: 'presented_questions',
      dbName: 'shown_qs',
      type: 'array',
      admin: {
        readOnly: true,
        description: '응답 시점에 실제로 노출된 문항 목록입니다.',
      },
      fields: [
        {
          name: 'question',
          type: 'relationship',
          relationTo: 'feature_survey_questions',
          required: true,
        },
        { name: 'question_key', type: 'text', required: true },
        {
          name: 'question_title',
          type: 'json',
          defaultValue: { en: '', ja: '', ko: '' },
        },
        { name: 'question_type', type: 'text', required: true },
        { name: 'required', type: 'checkbox', defaultValue: false },
        { name: 'is_randomized', type: 'checkbox', defaultValue: false },
        { name: 'priority', type: 'number', defaultValue: 0 },
        { name: 'order', type: 'number', defaultValue: 0 },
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
        { name: 'question_key', type: 'text' },
        {
          name: 'question_title',
          type: 'json',
          defaultValue: { en: '', ja: '', ko: '' },
        },
        { name: 'question_type', type: 'text' },
        {
          name: 'selected_option_keys',
          type: 'array',
          fields: [{ name: 'key', type: 'text', required: true }],
        },
        { name: 'selected_options_snapshot', type: 'json', defaultValue: [] },
        { name: 'answer_payload', type: 'json', defaultValue: {} },
        {
          name: 'resolved_feature_mappings',
          dbName: 'maps',
          type: 'array',
          fields: [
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
              defaultValue: 0,
            },
            {
              name: 'weight',
              type: 'number',
              min: 0,
              max: 10,
              defaultValue: 1,
            },
            { name: 'reason', type: 'text', maxLength: 300 },
          ],
        },
      ],
    },
    {
      name: 'resolved_feature_mappings',
      dbName: 'maps_total',
      type: 'array',
      admin: {
        readOnly: true,
        description:
          '원본 설문 응답에서 계산된 전체 feature mapping 스냅샷입니다.',
      },
      fields: [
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
          defaultValue: 0,
        },
        { name: 'weight', type: 'number', min: 0, max: 10, defaultValue: 1 },
        { name: 'reason', type: 'text', maxLength: 300 },
      ],
    },
    {
      name: 'responded_question_count',
      type: 'number',
      defaultValue: 0,
      admin: {
        readOnly: true,
        description: '원본 설문에서 응답한 문항 수입니다.',
      },
    },
    {
      name: 'presented_question_count',
      type: 'number',
      defaultValue: 0,
      admin: {
        readOnly: true,
        description: '원본 설문에 노출된 문항 수입니다.',
      },
    },
    {
      name: 'generated_feature_count',
      type: 'number',
      defaultValue: 0,
      admin: {
        readOnly: true,
        description: '원본 설문에서 생성된 feature 개수입니다.',
      },
    },
    {
      name: 'generated_feature_type_count',
      type: 'number',
      defaultValue: 0,
      admin: {
        readOnly: true,
        description: '원본 설문에서 생성된 서로 다른 feature type 수입니다.',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Active', value: 'active' },
        { label: 'Needs Update', value: 'needs_update' },
      ],
      admin: {
        description: '설문 기반 취향 프로필의 계산 상태입니다.',
      },
    },
    {
      name: 'survey_response_count',
      type: 'number',
      min: 0,
      defaultValue: 0,
      admin: {
        readOnly: true,
        description: '설문 기반으로 집계된 응답 수입니다.',
      },
    },
    {
      name: 'survey_type_count',
      type: 'number',
      min: 0,
      defaultValue: 0,
      admin: {
        readOnly: true,
        description: '설문 기반으로 반영된 서로 다른 survey type 수입니다.',
      },
    },
    {
      name: 'feature_scores',
      label: 'Feature Scores',
      type: 'array',
      admin: {
        description:
          '설문 응답에서 계산된 type/value별 취향 점수 스냅샷입니다.',
      },
      fields: [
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
          defaultValue: 0,
        },
        {
          name: 'weight',
          type: 'number',
          min: 0,
          max: 10,
          defaultValue: 1,
        },
        {
          name: 'source',
          type: 'text',
          defaultValue: 'feature_user_surveys',
          admin: {
            readOnly: true,
          },
        },
        {
          name: 'reason',
          type: 'text',
          maxLength: 300,
        },
      ],
    },
    {
      name: 'match_vector',
      type: 'json',
      defaultValue: {},
      admin: {
        description: '추천 매칭 계산용으로 정규화된 survey score map',
      },
    },
    {
      name: 'confidence_score',
      type: 'number',
      min: 0,
      max: 1,
      defaultValue: 0,
      admin: {
        description: '설문 기반 취향 점수의 신뢰도',
      },
    },
    {
      name: 'summary',
      type: 'json',
      defaultValue: {
        ko: '',
        ja: '',
        en: '',
      },
      admin: {
        description: '설문 기반 취향 프로필에 대한 짧은 요약입니다.',
      },
    },
    {
      name: 'strong_preferences',
      type: 'array',
      admin: {
        description: '설문 기반으로 강하게 드러난 선호입니다.',
      },
      fields: [
        { name: 'type', type: 'text', required: true },
        { name: 'value', type: 'text', required: true },
        {
          name: 'label',
          type: 'json',
          defaultValue: { ko: '', ja: '', en: '' },
        },
        { name: 'score', type: 'number', min: 0, max: 10, defaultValue: 0 },
      ],
    },
    {
      name: 'weak_preferences',
      type: 'array',
      admin: {
        description: '설문 기반으로 약하게 드러난 선호입니다.',
      },
      fields: [
        { name: 'type', type: 'text', required: true },
        { name: 'value', type: 'text', required: true },
        { name: 'reason', type: 'text', maxLength: 300 },
      ],
    },
    {
      name: 'latest_survey_response_at',
      type: 'date',
      admin: {
        readOnly: true,
        description: '가장 최근에 반영된 설문 응답 시각입니다.',
      },
    },
    {
      name: 'last_calculated_at',
      type: 'date',
      admin: {
        readOnly: true,
        description: '설문 기반 취향 프로필이 마지막으로 계산된 시각입니다.',
      },
    },
  ],
}
