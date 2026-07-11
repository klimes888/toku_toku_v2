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
} from './utils/shared'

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
      admin: {
        description: '앙케이트의 운영 목적과 사용 시나리오입니다.',
      },
    },
    {
      name: 'version',
      type: 'number',
      required: true,
      min: 1,
      defaultValue: 1,
      index: true,
      admin: {
        description:
          '같은 type 내에서의 버전 번호입니다. 구조가 바뀌면 새 버전을 만듭니다.',
      },
    },
    createLocalizedJsonField({
      name: 'title',
      label: 'Title',
      required: true,
      description: '관리자와 사용자에게 보여줄 앙케이트 제목입니다.',
    }),
    createLocalizedJsonField({
      name: 'description',
      label: 'Description',
      description: '앙케이트 목적이나 안내 문구를 적는 설명입니다.',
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
      description: '완료 후 노출할 짧은 제목입니다.',
    }),
    createLocalizedJsonField({
      name: 'completion_description',
      label: 'Completion Description',
      description: '완료 후 노출할 안내 문구입니다.',
    }),
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [...FEATURE_SURVEY_STATUS_OPTIONS],
      index: true,
      admin: {
        description: '초안, 공개, 종료, 보관 상태를 구분합니다.',
      },
    },
    {
      name: 'current_active',
      type: 'checkbox',
      defaultValue: false,
      index: true,
      admin: {
        description: '현재 사용자에게 실제 노출 중인 활성 버전인지 표시합니다.',
      },
    },
    {
      name: 'min_answer_count',
      type: 'number',
      required: true,
      min: 1,
      defaultValue: 3,
      admin: {
        description: '완료 판정에 필요한 최소 응답 문항 수입니다.',
      },
    },
    {
      name: 'min_feature_count',
      type: 'number',
      required: true,
      min: 1,
      defaultValue: 3,
      admin: {
        description: '완료 판정에 필요한 최소 생성 feature 수입니다.',
      },
    },
    {
      name: 'min_feature_type_count',
      type: 'number',
      required: true,
      min: 1,
      defaultValue: 3,
      admin: {
        description: '완료 판정에 필요한 최소 feature type 수입니다.',
      },
    },
    {
      name: 'question_selection_mode',
      type: 'select',
      required: true,
      defaultValue: 'fixed',
      options: [...FEATURE_SURVEY_SELECTION_MODE_OPTIONS],
      admin: {
        description:
          '문항을 고정 순서로 낼지, 조건에 따라 랜덤으로 섞을지 정합니다.',
      },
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
      admin: {
        description: '사용자가 해당 앙케이트를 건너뛸 수 있는지 여부입니다.',
      },
    },
    {
      name: 'allow_resume',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        description: '중단한 앙케이트를 이어서 응답할 수 있는지 여부입니다.',
      },
    },
    {
      name: 'reexposure_policy',
      type: 'select',
      required: true,
      defaultValue: 'once',
      options: [...FEATURE_SURVEY_REEXPOSURE_POLICY_OPTIONS],
      admin: {
        description: '같은 유저에게 앙케이트를 다시 보여줄 기준입니다.',
      },
    },
    {
      name: 'reexpose_after_days',
      type: 'number',
      min: 1,
      admin: {
        description:
          'after_days 정책일 때 다시 노출하기까지의 대기 일수입니다.',
        condition: (_, siblingData) =>
          siblingData?.reexposure_policy === 'after_days',
      },
    },
    {
      name: 'exposure_notes',
      type: 'textarea',
      admin: {
        description: '운영 노트나 노출 정책 메모를 적는 보조 필드입니다.',
      },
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
