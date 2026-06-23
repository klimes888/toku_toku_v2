export type OpenState = 'all' | 'open' | 'closed'

export type SpecialFilterType = 'category' | 'feature'

export type SpecialFilterRule = {
  key: string
  label: string
  score: number
  type: SpecialFilterType
  featureKeys?: string[]
}

export const STORE_CATEGORIES = [
  '전체',
  '이자카야',
  '야키토리',
  '선술집',
  '사케바',
]
export const DRINK_CATEGORIES = [
  '전체',
  '사케',
  '하이볼',
  '맥주',
  '소주',
  '와인',
]
export const PRICE_CATEGORIES = [
  '전체',
  '0엔 ~ 1,000엔',
  '1,000엔 ~ 3,000엔',
  '3,000엔 ~ 5,000엔',
  '5,000엔 ~ 10,000엔',
  '1만엔 ~ 5만엔',
  '5만엔 이상',
]

export const DEFAULT_STORE_CATEGORY = STORE_CATEGORIES[0] ?? '전체'
export const DEFAULT_DRINK_CATEGORY = DRINK_CATEGORIES[0] ?? '전체'
export const DEFAULT_PRICE_CATEGORY = PRICE_CATEGORIES[0] ?? '전체'

export const SPECIAL_FILTERS: SpecialFilterRule[] = [
  { key: 'yatai', label: '야타이', type: 'category', score: 7 },
  { key: 'tachinomi', label: '타치노미', type: 'category', score: 7 },
  { key: 'snack_bar', label: '스낵바', type: 'category', score: 7 },
  {
    key: 'quiet',
    label: '조용한',
    type: 'feature',
    score: 7,
    featureKeys: ['mood:quiet'],
  },
  {
    key: 'hidden',
    label: '숨겨진 술집',
    type: 'feature',
    score: 7,
    featureKeys: ['mood:hidden'],
  },
  {
    key: 'low_price',
    label: '가성비',
    type: 'feature',
    score: 7,
    featureKeys: ['budget:low_price'],
  },
  {
    key: 'retro',
    label: '레트로',
    type: 'feature',
    score: 7,
    featureKeys: ['mood:retro'],
  },
  {
    key: 'drink_alone',
    label: '혼술',
    type: 'feature',
    score: 7,
    featureKeys: ['purpose:drink_alone'],
  },
  {
    key: 'meet_people:opposite_sex_talk',
    label: '이성 만남',
    type: 'feature',
    score: 7,
    featureKeys: ['purpose:meet_people', 'purpose:opposite_sex_talk'],
  },
]

export type SpecialKey = (typeof SPECIAL_FILTERS)[number]['key']

const SPECIAL_FILTER_BY_KEY = new Map(
  SPECIAL_FILTERS.map((item) => [item.key, item]),
)

export function normalizeSpecials(value: string | null): string[] {
  if (!value) return []
  const allowed = SPECIAL_FILTERS.map((item) => item.key)
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item): item is SpecialKey => allowed.includes(item as SpecialKey))
}

export function getSpecialFilterLabel(value: string): string {
  return SPECIAL_FILTER_BY_KEY.get(value)?.label ?? value.replaceAll('_', ' ')
}

export function getSpecialFilterRule(value: string): SpecialFilterRule | null {
  return SPECIAL_FILTER_BY_KEY.get(value) ?? null
}

export function isFilterOption<T extends readonly string[]>(
  value: string | null,
  options: T,
): value is T[number] {
  return (
    typeof value === 'string' && (options as readonly string[]).includes(value)
  )
}
