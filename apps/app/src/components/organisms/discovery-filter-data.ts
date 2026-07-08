export type OpenState = 'all' | 'open' | 'closed'

export type LocationFilterOption = {
  description?: string
  disabled?: boolean
  key: string
  label: string
}

export const LOCATION_FILTER_OPTIONS: LocationFilterOption[] = [
  { key: '전체', label: '전체' },
  { key: 'fukuoka', label: '후쿠오카' },
  {
    key: 'osaka',
    label: '오사카',
    disabled: true,
    description: 'Coming Soon',
  },
  {
    key: 'kitakyushu',
    label: '기타큐슈',
    disabled: true,
    description: 'Coming Soon',
  },
]

const LOCATION_FILTER_BY_KEY = new Map(
  LOCATION_FILTER_OPTIONS.map((item) => [item.key, item]),
)

export function getLocationFilterLabel(value: string): string {
  return LOCATION_FILTER_BY_KEY.get(value)?.label ?? value
}

export type SpecialFilterType = 'category' | 'feature'

export type SpecialFilterRule = {
  key: string
  label: string
  score: number
  type: SpecialFilterType
  featureKeys?: string[]
}

export type PriceCategory = {
  key: string
  label: string
  max: number | null
  min: number | null
}

export type PriceRange = [number, number]

export const PRICE_RANGE_MAX = 30000

export const PRICE_CATEGORIES: PriceCategory[] = [
  { key: 'all', label: '전체', min: null, max: null },
  { key: 'under_1000', label: '0엔 ~ 1,000엔', min: 0, max: 1000 },
  { key: 'under_3000', label: '1,000엔 ~ 3,000엔', min: 1000, max: 3000 },
  { key: 'under_5000', label: '3,000엔 ~ 5,000엔', min: 3000, max: 5000 },
  {
    key: 'under_10000',
    label: '5,000엔 ~ 10,000엔',
    min: 5000,
    max: 10000,
  },
  {
    key: 'under_50000',
    label: '1만엔 ~ 3만엔',
    min: 10000,
    max: 30000,
  },
  { key: 'over_30000', label: '3만엔 이상', min: 30000, max: null },
]

export const DEFAULT_PRICE_CATEGORY = PRICE_CATEGORIES[0]?.label ?? '전체'

export const DEFAULT_PRICE_RANGE: PriceRange = [0, PRICE_RANGE_MAX]

export function getPriceCategoryByLabel(label: string): PriceCategory | null {
  return PRICE_CATEGORIES.find((item) => item.label === label) ?? null
}

export function getPriceCategoryByKey(key: string): PriceCategory | null {
  return PRICE_CATEGORIES.find((item) => item.key === key) ?? null
}

function formatPrice(value: number): string {
  return `${new Intl.NumberFormat('ko-KR').format(value)}엔`
}

export function getPriceLabelFromRange(range: PriceRange): string {
  const [min, max] = range
  const normalizedMin = Math.max(0, Math.min(min, PRICE_RANGE_MAX))
  const normalizedMax = Math.max(normalizedMin, Math.min(max, PRICE_RANGE_MAX))

  const preset =
    PRICE_CATEGORIES.find(
      (item) =>
        (item.min ?? 0) === normalizedMin &&
        (item.max ?? PRICE_RANGE_MAX) === normalizedMax,
    ) ?? null

  if (preset) return preset.label

  if (normalizedMin <= 0 && normalizedMax >= PRICE_RANGE_MAX) {
    return DEFAULT_PRICE_CATEGORY
  }

  if (normalizedMax >= PRICE_RANGE_MAX) {
    return `${formatPrice(normalizedMin)} 이상`
  }

  return `${formatPrice(normalizedMin)} ~ ${formatPrice(normalizedMax)}`
}

export function getPriceRangeFromLabel(label: string): PriceRange {
  const category = getPriceCategoryByLabel(label)
  if (!category || category.key === 'all') return DEFAULT_PRICE_RANGE

  return [category.min ?? 0, category.max ?? PRICE_RANGE_MAX] as PriceRange
}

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
