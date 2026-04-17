import {
  buildCategoryTree,
  type CategoryItem,
  type CategoryName,
} from '../categories'

export type LocationCategoryItem = CategoryItem & {
  full_path: string
}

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
