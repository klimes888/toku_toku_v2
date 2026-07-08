import {
  buildCategoryTree,
  type CategoryItem,
  type CategoryName,
} from '../categories'

export type LocationCategoryKind =
  | 'root'
  | 'country'
  | 'prefecture'
  | 'city'
  | 'ward'
  | 'district'
  | 'chome'
  | 'area'

export type LocationCategoryItem = CategoryItem & {
  full_path: string
  kind: LocationCategoryKind
  level: number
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
  function inferKind(depth: number): LocationCategoryKind {
    if (depth <= 0) return 'root'
    if (depth === 1) return 'country'
    if (depth === 2) return 'prefecture'
    if (depth === 3) return 'city'
    if (depth === 4) return 'ward'
    if (depth === 5) return 'district'
    if (depth === 6) return 'chome'
    return 'area'
  }

  return buildCategoryTree({
    root,
    source,
    translateLabel,
  }).map((item) => ({
    ...item,
    full_path: item.path,
    kind: inferKind(item.depth),
    level: item.depth,
  }))
}

export function buildLocationCategories(source: string) {
  return buildLocationCategoryTree({
    root: {
      slug: 'location',
      name: { en: 'Location', ko: '위치', ja: 'エリア' },
    },
    source,
    translateLabel: undefined,
  })
}
