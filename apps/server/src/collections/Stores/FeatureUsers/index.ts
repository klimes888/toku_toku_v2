import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const FeatureUsers: ExtendCollectType = {
  slug: 'feature_users',
  labels: COLLECTION_LABELS.feature_users,
  admin: {
    useAsTitle: 'profile',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: [
      'profile',
      'status',
      'preference_completeness',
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
    },
    {
      name: 'preference_completeness',
      type: 'number',
      min: 0,
      max: 1,
      defaultValue: 0,
      admin: {
        description: '유저 취향 데이터가 얼마나 충분한지',
      },
    },
    {
      name: 'feature_scores',
      label: 'Feature Scores',
      type: 'array',
      admin: {
        description:
          '온보딩, 설문, 행동 데이터를 rule 기반으로 계산한 유저 type/value별 취향 점수.',
      },
      fields: [
        {
          name: 'type',
          type: 'select',
          required: true,
          options: [
            { label: 'drink', value: 'drink' },
            { label: 'purpose', value: 'purpose' },
            { label: 'store_type', value: 'store_type' },
            { label: 'mood', value: 'mood' },
            { label: 'age_group', value: 'age_group' },
            { label: 'budget', value: 'budget' },
            { label: 'nationality', value: 'nationality' },
            { label: 'gender_group', value: 'gender_group' },
            { label: 'companions', value: 'companions' },
            { label: 'food', value: 'food' },
          ],
        },
        {
          name: 'value',
          type: 'text',
          required: true,
        },
        {
          name: 'score',
          type: 'number',
          min: 0,
          max: 10,
          required: true,
          defaultValue: 0,
          admin: {
            description:
              '유저가 해당 feature를 얼마나 선호하는지 나타내는 0~10 점수.',
          },
        },
        {
          name: 'negative_score',
          type: 'number',
          min: 0,
          max: 10,
          defaultValue: 0,
          admin: {
            description:
              '유저가 해당 feature를 얼마나 피하는지 나타내는 0~10 점수.',
          },
        },
        {
          name: 'confidence_score',
          type: 'number',
          min: 0,
          max: 1,
          defaultValue: 0,
          admin: {
            description: '해당 유저 feature 점수의 신뢰도.',
          },
        },
        {
          name: 'source',
          type: 'select',
          defaultValue: 'rule',
          options: [
            { label: 'Onboarding', value: 'onboarding' },
            { label: 'Survey', value: 'survey' },
            { label: 'Behavior', value: 'behavior' },
            { label: 'Rule', value: 'rule' },
            { label: 'Admin', value: 'admin' },
          ],
        },
        {
          name: 'weight',
          type: 'number',
          min: 0,
          max: 10,
          defaultValue: 1,
          admin: {
            description: '매칭 계산 시 해당 feature의 가중치.',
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
        description: '추천 매칭 계산용으로 정규화된 feature score map',
      },
    },
    {
      name: 'confidence_score',
      type: 'number',
      min: 0,
      max: 1,
      defaultValue: 0,
      admin: {
        description: '유저 취향 점수의 신뢰도',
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
    },
    {
      name: 'strong_preferences',
      type: 'array',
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
      fields: [
        { name: 'type', type: 'text', required: true },
        { name: 'value', type: 'text', required: true },
        { name: 'reason', type: 'text', maxLength: 300 },
      ],
    },
    {
      name: 'last_calculated_at',
      type: 'date',
    },
  ],
}
