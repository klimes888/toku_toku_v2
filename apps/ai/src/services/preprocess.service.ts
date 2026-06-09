import type {
  CategoryCandidate,
  LocalizedText,
  MenuGroupPayload as CategorizationMenuGroupPayload,
  MenuPayload as CategorizationMenuPayload,
  StoreAddress,
  StorePayload as CategorizationStorePayload,
} from '../types/categorization.types'
import type {
  MenuGroupRewriteInput,
  MenuRewriteInput,
} from '../types/menu-content.types'
import type {
  StoreAddress as StoreContentAddress,
  StoreContentInput,
} from '../types/store-content.types'

type CompactCategoryEntry = {
  index: number
  label: string
  path: string
  slug: string
}

type CompactMenuPool = 'd' | 'f' | 'u'

const drinkKeywordPattern =
  /ビール|サワー|ハイボール|酎ハイ|チューハイ|焼酎|日本酒|ワイン|シャンパン|カクテル|ウイスキー|ウィスキー|梅酒|マッコリ|ジン|ウォッカ|ラム|テキーラ|ブランデー|ソーダ|コーラ|ジンジャーエール|ジュース|コーヒー|ラテ|エスプレッソ|カプチーノ|抹茶|紅茶|お茶|ウーロン|緑茶|水|炭酸|drink|beer|wine|whisky|whiskey|cocktail|juice|coffee|tea|soda|water/i

function asText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function localizedJa(value?: LocalizedText | null) {
  return asText(value?.ja)
}

function stringifyAddress(value?: StoreAddress | null) {
  if (!value) return ''

  return [
    asText(value.postal_code),
    asText(value.address_region),
    asText(value.address_locality),
    asText(value.street_address),
    asText(value.address_country),
  ]
    .filter(Boolean)
    .join(', ')
}

function shortPath(path?: string) {
  return asText(path).replace(/^food\//, '').replace(/^drink\//, '').replace(/^store\//, '')
}

function classifyMenuPoolFromText(value: string): CompactMenuPool {
  if (!value) return 'u'
  if (drinkKeywordPattern.test(value)) return 'd'
  return 'f'
}

export function isPriceOnlyText(value: string) {
  const text = asText(value)
  if (!text) return false
  return /^(?:¥\s*)?\d[\d,]*(?:\.\d+)?\s*(?:円|엔|won|ウォン|JPY|yen)?$/i.test(
    text.replace(/\s+/g, ''),
  )
}

function encodeMenuType(value: 'food' | 'party' | 'drink' | 'info') {
  if (value === 'party') return 'p'
  if (value === 'drink') return 'd'
  if (value === 'info') return 'i'
  return 'f'
}

export function stringifyCompactAddress(address: StoreContentAddress) {
  return [
    asText(address.postal_code),
    asText(address.address_region),
    asText(address.address_locality),
    asText(address.street_address),
    asText(address.address_country),
  ]
    .filter(Boolean)
    .join(', ')
}

export function buildCompactStoreContentPayload(input: StoreContentInput) {
  return {
    s: [
      input.store.name_ja,
      input.store.descript_ja,
      input.store.sub_descript_ja,
      input.store.summary_ja,
      input.store.price_avg,
      input.store.total_rating,
      input.store.categories,
      input.store.address_ja,
    ],
    g: input.menu_groups.map((group) => [group.name_ja, group.description_ja]),
    m: input.representative_menus.map((menu) => [
      menu.group_name_ja,
      menu.title_ja,
      menu.description_ja,
      menu.price_text,
      menu.is_signature ? 1 : 0,
      encodeMenuType(menu.type),
    ]),
    r: input.ratings.map((rating) => [rating.type, rating.score]),
    p: input.payments.map((payment) => [payment.type, payment.label, payment.value]),
    rc: [
      input.reviews.totals.tabelog_review_total_count,
      input.reviews.totals.google_review_total_count,
    ],
    rt: input.reviews.tabelog.map((review) => [
      review.rating,
      review.meal_type,
      review.visit_date,
      review.title,
      review.comment,
    ]),
    rg: input.reviews.google.map((review) => [
      review.rating_aria_label,
      review.review_date,
      review.review_text,
    ]),
  }
}

export function buildCompactMenuRewritePayload(input: MenuRewriteInput) {
  return {
    m: [
      input.title_ja,
      input.description_ja,
      input.group_name_ja,
      input.price_text,
      input.title_is_price_only ? 1 : 0,
      encodeMenuType(input.type),
    ],
  }
}

export function buildCompactMenuTypeReviewPayload(args: {
  menuGroups: CategorizationMenuGroupPayload[]
  menus: CategorizationMenuPayload[]
}) {
  const groupNameByKey = new Map(args.menuGroups.map((group) => [group.key, localizedJa(group.name)]))

  return {
    items: args.menus.map((menu) => {
      const groupName = menu.group_key ? groupNameByKey.get(menu.group_key) ?? '' : ''
      const title = localizedJa(menu.title)
      const description = localizedJa(menu.description)
      return [
        menu.key,
        encodeMenuType(menu.type),
        groupName,
        title,
        description,
        asText(menu.price_text),
      ]
    }),
  }
}

export function buildCompactMenuGroupRewritePayload(input: MenuGroupRewriteInput) {
  return {
    g: [input.name_ja, input.description_ja],
  }
}

export function buildCompactCategoryIndex(categories: CategoryCandidate[]) {
  const entries: CompactCategoryEntry[] = categories.map((category, index) => ({
    index,
    label: asText(category.label),
    path: shortPath(category.full_path),
    slug: category.slug,
  }))

  return {
    entries,
    lines: entries.map((entry) => `${entry.index}|${entry.slug}|${entry.label}|${entry.path}`).join('\n'),
    slugByIndex: new Map(entries.map((entry) => [entry.index, entry.slug])),
  }
}

export function buildCompactStoreCategorizationPayload(args: {
  menuGroups: CategorizationMenuGroupPayload[]
  menus: CategorizationMenuPayload[]
  store: CategorizationStorePayload
}) {
  const representativeMenus = args.menus.slice(0, 12).map((menu) => [
    localizedJa(menu.title),
    localizedJa(menu.description),
    asText(menu.price_text),
    encodeMenuType(menu.type),
  ])

  const menuGroups = args.menuGroups
    .slice(0, 8)
    .map((group) => localizedJa(group.name))
    .filter(Boolean)

  return {
    s: [
      localizedJa(args.store.name),
      Array.isArray(args.store.genres) ? args.store.genres.filter(Boolean) : [],
      localizedJa(args.store.descript),
      localizedJa(args.store.sub_descript),
      localizedJa(args.store.summary),
      asText(args.store.price_avg),
      args.store.avg_price ?? null,
    ],
    g: menuGroups,
    m: representativeMenus,
  }
}

export function buildCompactStoreLocationCategorizationPayload(args: {
  store: CategorizationStorePayload
}) {
  return {
    s: [
      localizedJa(args.store.name),
      stringifyAddress(args.store.address?.ja),
      localizedJa(args.store.descript),
      localizedJa(args.store.sub_descript),
      localizedJa(args.store.summary),
      Array.isArray(args.store.genres) ? args.store.genres.filter(Boolean) : [],
    ],
  }
}

export function buildCompactMenuCategorizationPayload(args: {
  menuGroups: CategorizationMenuGroupPayload[]
  menus: CategorizationMenuPayload[]
}) {
  const groupNameByKey = new Map(args.menuGroups.map((group) => [group.key, localizedJa(group.name)]))
  const menuPools = args.menus.map((menu) => {
    const groupName = menu.group_key ? groupNameByKey.get(menu.group_key) ?? '' : ''
    const title = localizedJa(menu.title)
    const description = localizedJa(menu.description)
    const pool = classifyMenuPoolFromText([groupName, title, description].filter(Boolean).join(' '))

    return {
      groupName,
      pool,
      row: [menu.key, pool, groupName, title, description, asText(menu.price_text), encodeMenuType(menu.type)],
    }
  })

  const pools = new Set(menuPools.map((item) => item.pool))

  return {
    items: menuPools.map((item) => item.row),
    needsDrinkPool: pools.has('d') || pools.has('u'),
    needsFoodPool: pools.has('f') || pools.has('u'),
  }
}

export function normalizeCategorySelection(args: {
  allowedSlugs: Set<string>
  maxCount: number
  slugByIndex?: Map<number, string>
  value: unknown
}) {
  if (!Array.isArray(args.value)) return []

  const unique = new Set<string>()

  for (const item of args.value) {
    let slug = ''

    if (typeof item === 'number' && Number.isInteger(item)) {
      slug = args.slugByIndex?.get(item) ?? ''
    } else if (typeof item === 'string') {
      const trimmed = item.trim()
      if (/^\d+$/.test(trimmed)) {
        slug = args.slugByIndex?.get(Number(trimmed)) ?? ''
      } else {
        slug = trimmed
      }
    }

    if (!slug || !args.allowedSlugs.has(slug) || unique.has(slug)) continue

    unique.add(slug)
    if (unique.size >= args.maxCount) break
  }

  return Array.from(unique)
}
