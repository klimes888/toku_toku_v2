import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import {
  FEATURE_TAG_TYPE_OPTIONS,
  FEATURE_TAG_VALUES,
  type FeatureTagType,
} from '@/components/Admin/FeatureTagValueField/options'

/*
  FeatureTags는 매장/유저 feature 사전이다.
  현재 정의된 type/value 조합은 apps/server/src/components/Admin/FeatureTagValueField/options.ts
  를 기준으로 유지한다.
*/

export const FeatureTags: ExtendCollectType = {
  slug: 'feature_tags',
  labels: COLLECTION_LABELS.feature_tags,
  access: {
    read: () => true,
    create: () => true,
    update: () => true,
    delete: () => false,
  },
  admin: {
    useAsTitle: 'id',
    group: ADMIN_GROUPS.INTELLIGENCE,
  },
  fields: [
    {
      name: 'type',
      type: 'select',
      required: true,
      options: FEATURE_TAG_TYPE_OPTIONS,
    },
    {
      name: 'value',
      type: 'text',
      validate: (
        value: unknown,
        args: { siblingData?: { type?: unknown } },
      ) => {
        const type = args.siblingData?.type as FeatureTagType | undefined
        const normalizedValue = typeof value === 'string' ? value : ''

        if (!type || !(type in FEATURE_TAG_VALUES)) {
          return 'type을 먼저 선택해주세요.'
        }

        const allowedValues = FEATURE_TAG_VALUES[type] as readonly string[]

        if (!allowedValues.includes(normalizedValue)) {
          return `${type} value는 다음 값 중 하나여야 합니다: ${allowedValues.join(', ')}`
        }

        return true
      },
      defaultValue: 'beer',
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
      max: 10,
      defaultValue: 0,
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
      defaultValue: 1,
      admin: {
        description: '이 score가 얼마나 신뢰도가 있는가?',
        // ex)
        // 관리자가 직접 입력한 수치라면 → confidence 1.0
        // AI가 리뷰 3개만 보고 추정한 수치라면 → confidence 0.3
        // 유저가 온보딩에서 직접 선택한 수치라면 → confidence 0.9
        // 유저 행동을 보고 추정한 수치라면 → confidence 0.5
      },
    },
    {
      // 해당 항목이 얼마나 중요한지 혹은 비중을 많이 차지하는지
      name: 'weight',
      type: 'number',
      min: 0,
      max: 1,
      defaultValue: 1,
    },
    {
      name: 'source',
      type: 'select',
      required: true,
      defaultValue: 'system',
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'AI', value: 'ai' },
        { label: 'User', value: 'user' },
        { label: 'System', value: 'system' },
      ],
    },
    {
      name: 'reason',
      type: 'text',
      maxLength: 300,
    },
    {
      name: 'target',
      label: 'Target',
      type: 'relationship',
      relationTo: ['stores', 'profiles'],
      required: true,
    },
    {
      name: 'evidence',
      type: 'json',
      admin: {
        description: ` ex)
          source: onboarding,
          question: 좋아하는 분위기는?,
          answer: 조용한 곳
        `,
      },
    },
  ],
}
