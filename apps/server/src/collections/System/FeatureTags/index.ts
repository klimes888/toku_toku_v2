import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import {
  FEATURE_TAG_VALUES,
  type FeatureTagType,
} from '@/components/Admin/FeatureTagValueField/options'

/*
  -- StoreTags는 태그 사전
  매장 목적에 따라 AI에 활용
  drink       = 무엇을 마시기 좋은가
  purpose     = 어떤 목적으로 가기 좋은가
  store_type  = 어떤 형태의 술집인가
  mood        = 어떤 분위기인가
  age_group   = 어떤 사용자층에게 잘 맞는가
  budget      = 어떤 예산대인가
  nationality = 어떤 국가에 선호적인가
  gender_group= 어떤 성별이 참여하는가
  companions  = 어떤 사람이 참여하는가
  food        = 어떤 음식을 선호하는가

  === type & value ===
  drink: [beer, wine, rice_wine, fruit_fermented, whiskey,vodka,gin,rum,tequila,mezcal,brandy,asian_spirits,fruit_liqueur,herbal_liqueur,cream_liqueur,nut_liqueur,coffee_liqueur,highball,sour,classic,tropical,agave_based, non_alcoholic]
  purpose: [drink_alone, opposite_sex_talk, just_talk, meet_people, travel_friendly, dining_together, dining_family, exploration]
  store_type: ['tachinomi', 'snack_bar', 'yakitori', 'izakaya', 'bar', 'restaurant', 'ramen', 'yatai']
  mood: ['quiet', 'lively', 'cozy', 'romantic', 'local', 'casual', 'premium', 'retro', 'hidden']
  age_group: ['20s', '30s', '40s', '50s_plus']
  

  === score ===
  주관적인 점수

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
