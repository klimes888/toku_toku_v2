export type OpenState = 'all' | 'open' | 'closed'

export type SpecialKey =
  | 'yatai'
  | 'tachinomi'
  | 'snack_bar'
  | 'hidden'
  | 'retro'

export const STORE_CATEGORIES = ['전체', '이자카야', '야키토리', '선술집', '사케바']
export const DRINK_CATEGORIES = ['전체', '사케', '하이볼', '맥주', '소주', '와인']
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

export const SPECIAL_FILTERS: Array<{ key: SpecialKey; label: string }> = [
  { key: 'yatai', label: '야타이' },
  { key: 'tachinomi', label: '타치노미' },
  { key: 'snack_bar', label: '스낵바' },
  { key: 'hidden', label: '숨은 술집' },
  { key: 'retro', label: '레트로' },
] as const

export function normalizeSpecials(value: string | null): SpecialKey[] {
  if (!value) return []
  const allowed: SpecialKey[] = SPECIAL_FILTERS.map((item) => item.key)
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item): item is SpecialKey => (allowed as string[]).includes(item))
}

export function isFilterOption<T extends readonly string[]>(
  value: string | null,
  options: T,
): value is T[number] {
  return typeof value === 'string' && (options as readonly string[]).includes(value)
}
