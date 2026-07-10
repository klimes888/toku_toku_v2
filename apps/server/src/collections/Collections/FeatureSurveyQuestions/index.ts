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
          typeof nextData.survey === 'string' ||
          typeof nextData.survey === 'number'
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
          throw new Error(
            'min_select_count는 max_select_count보다 클 수 없습니다.',
          )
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
      admin: {
        description: '어느 앙케이트 정의에 속하는 문항인지 지정합니다.',
      },
    },
    {
      name: 'key',
      type: 'text',
      required: true,
      index: true,
      admin: {
        description: '같은 앙케이트 안에서 고유한 문항 식별자입니다.',
      },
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
      description: '문항의 질문 제목입니다.',
    }),
    createLocalizedJsonField({
      name: 'description',
      label: 'Description',
      description: '문항에 붙는 보조 설명입니다.',
    }),
    {
      name: 'question_type',
      type: 'select',
      required: true,
      options: [...FEATURE_SURVEY_QUESTION_UI_TYPE_OPTIONS],
      admin: {
        description: '응답 UI의 선택 방식입니다.',
      },
    },
    {
      name: 'layout_type',
      type: 'select',
      required: true,
      defaultValue: 'grid',
      options: [
        { label: 'Grid', value: 'grid' },
        { label: 'List', value: 'list' },
        { label: 'Binary Split', value: 'binary_split' },
        { label: 'Horizontal Scroll', value: 'horizontal_scroll' },
      ],
      admin: {
        description: '선택지를 화면에 배치하는 기본 레이아웃입니다.',
      },
    },
    {
      name: 'mobile_columns',
      type: 'number',
      min: 1,
      max: 2,
      defaultValue: 2,
      admin: {
        description: '모바일 화면의 선택지 열 수입니다.',
        condition: (_, siblingData) => siblingData?.layout_type === 'grid',
      },
    },
    {
      name: 'desktop_columns',
      type: 'number',
      min: 1,
      max: 4,
      defaultValue: 3,
      admin: {
        description: '데스크톱 화면의 선택지 열 수입니다.',
        condition: (_, siblingData) => siblingData?.layout_type === 'grid',
      },
    },
    {
      name: 'auto_advance',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description:
          '단일 선택 완료 후 다음 문항으로 자동 이동할지 여부입니다.',
        condition: (_, siblingData) =>
          siblingData?.question_type === 'single_choice' ||
          siblingData?.question_type === 'binary_choice' ||
          siblingData?.question_type === 'score_choice',
      },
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
          admin: {
            description: '선택지 고유 키입니다.',
          },
        },
        createLocalizedJsonField({
          name: 'title',
          label: 'Title',
          required: true,
          description: '선택지에 노출될 제목입니다.',
        }),
        createLocalizedJsonField({
          name: 'description',
          label: 'Description',
          description: '선택지에 붙는 보조 설명입니다.',
        }),
        {
          name: 'visual_type',
          type: 'select',
          required: true,
          defaultValue: 'text',
          options: [
            { label: 'Text Only', value: 'text' },
            { label: 'Photo', value: 'photo' },
            { label: 'Illustration', value: 'illustration' },
            { label: 'Icon', value: 'icon' },
            { label: 'Logo', value: 'logo' },
            { label: 'Emoji', value: 'emoji' },
          ],
        },
        {
          name: 'images',
          type: 'upload',
          relationTo: 'images',
          admin: {
            condition: (_, siblingData) =>
              siblingData?.visual_type === 'photo' ||
              siblingData?.visual_type === 'illustration' ||
              siblingData?.visual_type === 'logo',
          },
        },
        createLocalizedJsonField({
          name: 'media_alt',
          label: 'Media Alt',
        }),
        {
          name: 'icon_key',
          type: 'text',
          admin: {
            description: '프론트엔드 아이콘 맵에서 사용할 식별 키입니다.',
            condition: (_, siblingData) => siblingData?.visual_type === 'icon',
          },
        },
        {
          name: 'emoji',
          type: 'text',
          admin: {
            condition: (_, siblingData) => siblingData?.visual_type === 'emoji',
          },
        },
        {
          name: 'accent_theme',
          type: 'select',
          defaultValue: 'default',
          options: [
            { label: 'Default', value: 'default' },
            { label: 'Warm', value: 'warm' },
            { label: 'Cool', value: 'cool' },
            { label: 'Natural', value: 'natural' },
            { label: 'Dark', value: 'dark' },
            { label: 'Premium', value: 'premium' },
          ],
          admin: {
            description:
              '직접 색상값 대신 프론트엔드에서 매핑할 테마 키입니다.',
          },
        },
        {
          name: 'is_active',
          type: 'checkbox',
          defaultValue: true,
          admin: {
            description: '선택지를 현재 노출할지 여부입니다.',
          },
        },
        {
          name: 'order',
          type: 'number',
          defaultValue: 0,
          admin: {
            description: '같은 문항 내에서의 표시 순서입니다.',
          },
        },
        {
          name: 'feature_mappings',
          type: 'array',
          minRows: 1,
          required: true,
          admin: {
            description: '이 선택지가 생성하는 feature mapping 목록입니다.',
          },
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
