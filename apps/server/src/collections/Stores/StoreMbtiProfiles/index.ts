import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import type { Field } from 'payload'

const mbtiAxisFields: Field[] = [
  { name: 'introversion', type: 'number', min: 0, max: 100 },
  { name: 'extraversion', type: 'number', min: 0, max: 100 },
  { name: 'intuition', type: 'number', min: 0, max: 100 },
  { name: 'sensing', type: 'number', min: 0, max: 100 },
  { name: 'thinking', type: 'number', min: 0, max: 100 },
  { name: 'feeling', type: 'number', min: 0, max: 100 },
  { name: 'perceiving', type: 'number', min: 0, max: 100 },
  { name: 'judging', type: 'number', min: 0, max: 100 },
  { name: 'assertive', type: 'number', min: 0, max: 100 },
  { name: 'turbulent', type: 'number', min: 0, max: 100 },
]

export const StoreMbtiProfiles: ExtendCollectType = {
  slug: 'store_mbti_profiles',
  labels: COLLECTION_LABELS.store_mbti_profiles,
  access: {
    read: () => true,
    create: () => true,
    update: () => true,
    delete: () => false,
  },
  admin: {
    useAsTitle: 'store',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: [
      'store',
      'status',
      'source',
      'confidence_score',
      'last_calculated_at',
    ],
  },
  fields: [
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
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
        { label: 'Analyzing', value: 'analyzing' },
        { label: 'Analyzed', value: 'analyzed' },
        { label: 'Failed', value: 'failed' },
      ],
      index: true,
    },
    {
      name: 'source',
      type: 'select',
      required: true,
      defaultValue: 'ai',
      options: [
        { label: 'AI', value: 'ai' },
        { label: 'Admin', value: 'admin' },
        { label: 'System', value: 'system' },
      ],
    },
    {
      name: 'model_name',
      type: 'text',
      admin: {
        description: 'MBTI 축 분석에 사용한 모델명',
      },
    },
    {
      name: 'preferred_axes',
      label: 'Preferred MBTI Axes',
      type: 'group',
      admin: {
        description:
          '이 매장과 잘 맞는 유저 성향의 축별 강도. 각 값은 0~100.',
      },
      fields: mbtiAxisFields,
    },
    {
      name: 'mbti_type_scores',
      label: 'MBTI Type Scores',
      type: 'array',
      admin: {
        description:
          '16개 MBTI 유형별 매장 적합도. UI의 MBTI 궁합 퍼센트 표시용.',
      },
      fields: [
        {
          name: 'type',
          type: 'select',
          required: true,
          options: [
            { label: 'INTJ', value: 'INTJ' },
            { label: 'INTP', value: 'INTP' },
            { label: 'ENTJ', value: 'ENTJ' },
            { label: 'ENTP', value: 'ENTP' },
            { label: 'INFJ', value: 'INFJ' },
            { label: 'INFP', value: 'INFP' },
            { label: 'ENFJ', value: 'ENFJ' },
            { label: 'ENFP', value: 'ENFP' },
            { label: 'ISTJ', value: 'ISTJ' },
            { label: 'ISFJ', value: 'ISFJ' },
            { label: 'ESTJ', value: 'ESTJ' },
            { label: 'ESFJ', value: 'ESFJ' },
            { label: 'ISTP', value: 'ISTP' },
            { label: 'ISFP', value: 'ISFP' },
            { label: 'ESTP', value: 'ESTP' },
            { label: 'ESFP', value: 'ESFP' },
          ],
        },
        {
          name: 'score',
          type: 'number',
          min: 0,
          max: 100,
          required: true,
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
          name: 'reason',
          type: 'json',
          defaultValue: {
            ko: '',
            ja: '',
            en: '',
          },
        },
      ],
    },
    {
      name: 'axis_reasons',
      label: 'Axis Reasons',
      type: 'array',
      admin: {
        description: '축별 점수 판단 근거. 매장 상세 설명에 사용.',
      },
      fields: [
        {
          name: 'axis',
          type: 'select',
          required: true,
          options: [
            { label: 'Introversion', value: 'introversion' },
            { label: 'Extraversion', value: 'extraversion' },
            { label: 'Intuition', value: 'intuition' },
            { label: 'Sensing', value: 'sensing' },
            { label: 'Thinking', value: 'thinking' },
            { label: 'Feeling', value: 'feeling' },
            { label: 'Perceiving', value: 'perceiving' },
            { label: 'Judging', value: 'judging' },
            { label: 'Assertive', value: 'assertive' },
            { label: 'Turbulent', value: 'turbulent' },
          ],
        },
        {
          name: 'score',
          type: 'number',
          min: 0,
          max: 100,
          defaultValue: 0,
        },
        {
          name: 'reason',
          type: 'json',
          defaultValue: {
            ko: '',
            ja: '',
            en: '',
          },
        },
      ],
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
        description: '이 매장과 잘 맞는 MBTI 성향 요약.',
      },
    },
    {
      name: 'confidence_score',
      type: 'number',
      min: 0,
      max: 1,
      defaultValue: 0,
      admin: {
        description: '매장 MBTI 분석 전체 신뢰도.',
      },
    },
    {
      name: 'evidence',
      type: 'json',
      admin: {
        description: '리뷰, 메뉴, 좌석, 분위기 등 분석 근거.',
      },
    },
    {
      name: 'input_snapshot',
      type: 'json',
      admin: {
        description: 'AI 분석 입력으로 사용한 매장 요약 데이터.',
      },
    },
    {
      name: 'raw_ai_response',
      type: 'json',
      admin: {
        description: 'AI 원본 응답. 디버깅 및 재분석용.',
      },
    },
    {
      name: 'error_message',
      type: 'textarea',
      admin: {
        condition: (_, siblingData) => siblingData?.status === 'failed',
      },
    },
    {
      name: 'last_calculated_at',
      type: 'date',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
  ],
}
