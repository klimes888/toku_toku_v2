export type OpenState = 'all' | 'open' | 'closed'

// export type string =
//   | 'yatai'
//   | 'tachinomi'
//   | 'snack_bar'
//   | 'hidden'
//   | 'retro'
//   | 'low_price'
//   | 'drink_alone'
//   | 'meet_people'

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

export const SPECIAL_FILTERS: Array<{
  key: string
  label: string
  type: string
}> = [
  { key: 'yatai', label: '야타이', type: 'category' },
  { key: 'tachinomi', label: '타치노미', type: 'category' },
  { key: 'snack_bar', label: '스낵바', type: 'category' },
  { key: 'hidden', label: '숨겨진 술집', type: 'feature' },
  { key: 'low_price', label: '가성비', type: 'feature' },
  { key: 'retro', label: '레트로', type: 'feature' },
  { key: 'drink_alone', label: '혼술', type: 'feature' },
  { key: 'meet_people:opposite_sex_talk', label: '이성 만남', type: 'feature' },
] as const

export function normalizeSpecials(value: string | null): string[] {
  if (!value) return []
  const allowed: string[] = SPECIAL_FILTERS.map((item) => item.key)
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item): item is string => (allowed as string[]).includes(item))
}

export function isFilterOption<T extends readonly string[]>(
  value: string | null,
  options: T,
): value is T[number] {
  return (
    typeof value === 'string' && (options as readonly string[]).includes(value)
  )
}
