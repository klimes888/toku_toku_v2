export type CategoryName = {
  en: string
  ko: string
  ja: string
}

export type CategoryItem = {
  parent: string | null
  depth: number
  path: string
  name: CategoryName
  slug: string
  order: number
  is_active: boolean
  icon: null
  color: string
}

export type CategoryRootDefinition = {
  title: CategoryName
  descript: CategoryName
  slug: string
  parent: null
  order: number
  is_active: boolean
  icon: string
}

export const CATEGORY_ROOTS: CategoryRootDefinition[] = [
  {
    title: { en: 'Food', ja: '料理', ko: '음식' },
    descript: { en: 'Food categories', ja: '料理カテゴリー', ko: '음식 카테고리' },
    slug: 'food',
    parent: null,
    order: 1,
    is_active: true,
    icon: 'food',
  },
  {
    title: { en: 'Drink', ja: 'ドリンク', ko: '음료' },
    descript: { en: 'Drink categories', ja: 'ドリンクカテゴリー', ko: '음료 카테고리' },
    slug: 'drink',
    parent: null,
    order: 2,
    is_active: true,
    icon: 'drink',
  },
  {
    title: { en: 'Store Type', ja: '店舗タイプ', ko: '매장 유형' },
    descript: { en: 'Store type categories', ja: '店舗タイプカテゴリー', ko: '매장 유형 카테고리' },
    slug: 'store',
    parent: null,
    order: 3,
    is_active: true,
    icon: 'store',
  },
  {
    title: { en: 'Seat', ja: '座席', ko: '좌석' },
    descript: { en: 'Seat categories', ja: '座席カテゴリー', ko: '좌석 카테고리' },
    slug: 'seat',
    parent: null,
    order: 4,
    is_active: true,
    icon: 'seat',
  },
  {
    title: { en: 'Vibe', ja: '雰囲気', ko: '분위기' },
    descript: { en: 'Atmosphere categories', ja: '雰囲気カテゴリー', ko: '분위기 카테고리' },
    slug: 'vibe',
    parent: null,
    order: 5,
    is_active: true,
    icon: 'vibe',
  },
  {
    title: { en: 'Experience', ja: '特徴', ko: '특징' },
    descript: { en: 'Experience categories', ja: '特徴カテゴリー', ko: '매장 특징' },
    slug: 'experience',
    parent: null,
    order: 6,
    is_active: true,
    icon: 'experience',
  },
]

export type BuildCategoryTreeOptions = {
  root: {
    slug: string
    name: CategoryName
    order?: number
    icon?: null
    color?: string
  }
  source: string
  translateLabel?: (rawValue: string) => CategoryName
}

function toPathSegment(value: string) {
  return value
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/\//g, ' ')
    .replace(/&/g, ' and ')
    .replace(/-/g, '_')
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function toDefaultLabel(value: string) {
  return value
    .replace(/\([^)]*\)/g, '')
    .replace(/\//g, ' / ')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((part) => {
      if (!part) return part
      if (part.toUpperCase() === part && part.length <= 4) return part
      return part.charAt(0).toUpperCase() + part.slice(1)
    })
    .join(' ')
}

export function buildCategoryTree({
  root,
  source,
  translateLabel,
}: BuildCategoryTreeOptions): CategoryItem[] {
  const rootItem: CategoryItem = {
    parent: null,
    depth: 0,
    path: root.slug,
    name: root.name,
    slug: root.slug,
    order: root.order ?? 10,
    is_active: true,
    icon: root.icon ?? null,
    color: root.color ?? '',
  }

  const trail: Record<number, { slug: string; path: string }> = {
    0: { slug: rootItem.slug, path: rootItem.path },
  }
  let order = rootItem.order

  const items = source
    .split('\n')
    .map((line) => line.match(/^\s*((?:\d+\.)+)\s+(.*?)\s*$/))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => {
      const [, numbering, rawLabel] = match
      if (!numbering || !rawLabel) {
        throw new Error(`Invalid category line: ${match[0]}`)
      }

      const rawValue = rawLabel.trim()
      const depth = numbering.split('.').filter(Boolean).length
      const parent = trail[depth - 1]

      if (!parent) {
        throw new Error(`Missing parent for category line: ${match[0]}`)
      }

      const segment = toPathSegment(rawValue)
      const path = `${parent.path}/${segment}`
      const slug = `${parent.slug}_${segment}`
      const defaultLabel = toDefaultLabel(rawValue)

      const item: CategoryItem = {
        parent: parent.slug,
        depth,
        path,
        name:
          translateLabel?.(rawValue) ?? {
            en: defaultLabel,
            ko: defaultLabel,
            ja: defaultLabel,
          },
        slug,
        order: ++order,
        is_active: true,
        icon: null,
        color: '',
      }

      trail[depth] = { slug, path }
      for (const key of Object.keys(trail)) {
        if (Number(key) > depth) delete trail[Number(key)]
      }

      return item
    })

  return [rootItem, ...items]
}

export function buildFoodCategories(source: string) {
  return buildCategoryTree({
    root: {
      slug: 'food',
      name: { en: 'Food', ko: '음식', ja: '料理' },
    },
    source,
  })
}

export function buildDrinkCategories(source: string) {
  return buildCategoryTree({
    root: {
      slug: 'drink',
      name: { en: 'Drink', ko: '음료', ja: '飲料' },
    },
    source,
  })
}

export function buildSeatCategories(source: string) {
  return buildCategoryTree({
    root: {
      slug: 'seat',
      name: { en: 'Seat', ko: '좌석', ja: '座席' },
    },
    source,
  })
}

export function buildStoreCategories(source: string) {
  return buildCategoryTree({
    root: {
      slug: 'store',
      name: { en: 'Store Type', ko: '매장 타입', ja: '店舗タイプ' },
    },
    source,
  })
}
