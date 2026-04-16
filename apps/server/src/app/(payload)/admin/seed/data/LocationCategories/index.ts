import {
  buildCategoryTree,
  type CategoryItem,
  type CategoryName,
  type CategoryRootDefinition,
} from '../categories'

export type LocationCategoryItem = CategoryItem & {
  full_path: string
}

export const LOCATION_CATEGORY_ROOTS: CategoryRootDefinition[] = [
  {
    title: { en: 'Japan', ja: '日本', ko: '일본' },
    descript: { en: 'Japan', ja: '日本', ko: '일본' },
    slug: 'japan',
    parent: null,
    order: 1,
    is_active: true,
    icon: '',
  },
  {
    title: { en: 'Korea', ja: '韓国', ko: '한국' },
    descript: { en: 'Korea', ja: '韓国', ko: '한국' },
    slug: 'korea',
    parent: null,
    order: 2,
    is_active: true,
    icon: '',
  },
]

export type BuildLocationCategoryTreeOptions = {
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

export function buildLocationCategoryTree({
  root,
  source,
  translateLabel,
}: BuildLocationCategoryTreeOptions): LocationCategoryItem[] {
  return buildCategoryTree({
    root,
    source,
    translateLabel,
  }).map((item) => ({
    ...item,
    full_path: item.path,
  }))
}

export function buildLocationCategories(source: string) {
  return buildLocationCategoryTree({
    root: {
      slug: 'location',
      name: { en: 'Location', ko: '위치', ja: 'エリア' },
    },
    source,
  })
}
