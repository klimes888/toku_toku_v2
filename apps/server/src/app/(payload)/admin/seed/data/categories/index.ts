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
  kind?: string
  level?: number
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

function stripCommentBlocks(source: string): string {
  return source.replace(/<!--[\s\S]*?-->/g, '')
}

function toPathSegment(value: string) {
  return value
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/\//g, ' ')
    .replace(/&/g, ' and ')
    .replace(/_/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function toSlugSegment(value: string) {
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

function parseCategoryMeta(rawLabel: string): {
  kind: string | null
  label: string
  level: number | null
} {
  const [labelPart, ...metaParts] = rawLabel.split('|')
  const label = labelPart?.trim() ?? rawLabel.trim()
  const metaText = metaParts.join('|')
  const kindMatch = metaText.match(/\bkind\s*=\s*([a-z_]+)\b/i)
  const levelMatch = metaText.match(/\blevel\s*=\s*(\d+)\b/i)
  return {
    kind: kindMatch?.[1]?.trim().toLowerCase() ?? null,
    label,
    level: levelMatch ? Number(levelMatch[1]) : null,
  }
}

function getParentNumbering(numbering: string): string | null {
  const trimmed = numbering.trim()
  const parent = trimmed.replace(/\d+\.$/, '')
  return parent && parent !== trimmed ? parent : null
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
  const trailByNumbering: Record<string, { slug: string; path: string }> = {
    [rootItem.slug]: { slug: rootItem.slug, path: rootItem.path },
  }
  let order = rootItem.order

  const items = stripCommentBlocks(source)
    .split('\n')
    .map((line) => line.match(/^\s*((?:\d+\.)+)\s+(.*?)\s*$/))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => {
      const [, numbering, rawLabel] = match
      if (!numbering || !rawLabel) {
        throw new Error(`Invalid category line: ${match[0]}`)
      }

      const meta = parseCategoryMeta(rawLabel)
      const rawValue = meta.label
      const depth = meta.level ?? numbering.split('.').filter(Boolean).length
      const parentKey =
        getParentNumbering(numbering) ?? (depth > 0 ? rootItem.slug : null)
      const parent =
        (parentKey ? trailByNumbering[parentKey] : null) ?? trail[depth - 1]

      if (!parent) {
        throw new Error(`Missing parent for category line: ${match[0]}`)
      }

      const pathSegment = toPathSegment(rawValue)
      const slugSegment = toSlugSegment(rawValue)
      const path = `${parent.path}/${pathSegment}`
      const slug = `${parent.slug}_${slugSegment}`
      const defaultLabel = toDefaultLabel(rawValue)

      const item: CategoryItem = {
        parent: parent.slug,
        depth,
        path,
        name: translateLabel?.(rawValue) ?? {
          en: defaultLabel,
          ko: defaultLabel,
          ja: defaultLabel,
        },
        slug,
        order: ++order,
        is_active: true,
        icon: null,
        color: '',
        kind: meta.kind ?? undefined,
        level: depth,
      }

      trail[depth] = { slug, path }
      trailByNumbering[numbering.trim()] = { slug, path }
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
