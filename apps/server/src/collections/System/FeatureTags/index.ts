import { ExtendCollectType } from '@/collections/shared'

const FEATURE_TAG_VALUES = {
  drink: [
    'beer',
    'wine',
    'rice_wine',
    'fruit_fermented',
    'whiskey',
    'vodka',
    'gin',
    'rum',
    'tequila',
    'mezcal',
    'brandy',
    'asian_spirits',
    'fruit_liqueur',
    'herbal_liqueur',
    'cream_liqueur',
    'nut_liqueur',
    'coffee_liqueur',
    'highball',
    'sour',
    'classic',
    'tropical',
    'agave_based',
    'non_alcoholic',
  ],
  purpose: [
    'drink_alone',
    'opposite_sex_talk',
    'just_talk',
    'meet_people',
    'travel_friendly',
    'dining_together',
    'dining_family',
    'exploration',
  ],
  store_type: [
    'tachinomi',
    'snack_bar',
    'yakitori',
    'izakaya',
    'bar',
    'restaurant',
    'ramen',
    'yatai',
  ],
  mood: [
    'quiet',
    'lively',
    'cozy',
    'romantic',
    'local',
    'casual',
    'premium',
    'retro',
    'hidden',
  ],
  age_group: ['20s', '30s', '40s', '50s_plus'],
} as const

type FeatureTagType = keyof typeof FEATURE_TAG_VALUES

/*
  -- StoreTags는 태그 사전
  매장 목적에 따라 AI에 활용
  drink       = 무엇을 마시기 좋은가
  purpose     = 어떤 목적으로 가기 좋은가
  store_type  = 어떤 형태의 술집인가
  mood        = 어떤 분위기인가
  age_group  = 어떤 사용자층에게 잘 맞는가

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
  access: {
    read: () => true,
    create: () => true,
    update: () => true,
    delete: () => false,
  },
  admin: {
    useAsTitle: 'id',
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
        { label: 'age_group', value: 'age_group' }
      ]
    },
    {
      name: 'value',
      type: 'text',
      required: true,
      defaultValue: '',
      validate: (value: unknown, args: { siblingData?: { type?: unknown } }) => {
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
      admin: {
        description:
          '선택한 type에 허용된 value만 입력할 수 있습니다. 예: drink=beer/highball, mood=quiet/lively',
      },
    },
    {
      name: 'score',
      type: 'number',
      max: 10,
      defaultValue: 0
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
      relationTo: ['stores', 'users'],
      required: true,
    },
  ],
}
