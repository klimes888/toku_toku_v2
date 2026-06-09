import type { LLMClient } from '@repo/ai'

import {
  buildCompactCategoryIndex,
  buildCompactMenuCategorizationPayload,
  buildCompactStoreLocationCategorizationPayload,
  buildCompactStoreCategorizationPayload,
  normalizeCategorySelection,
} from './preprocess.service'
import type {
  CategorizationBatchOutput,
  CategoryCandidate,
  LocalizedText,
  MenuCategorizationItem,
  MenuGroupPayload,
  MenuPayload,
  SeatCategorizationItem,
  StorePayload,
} from '../types/categorization.types'

function asText(value?: string | null) {
  const text = value?.trim()
  return text ? text : ''
}

function localizedJa(value?: LocalizedText | null) {
  return asText(value?.ja)
}

function takeTop<T>(items: T[], count: number) {
  return items.slice(0, count)
}

function extractJsonObject<T>(value: string): T {
  const start = value.indexOf('{')
  const end = value.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(`Failed to parse JSON object from model response: ${value}`)
  }

  return JSON.parse(value.slice(start, end + 1)) as T
}

function safeExtractJsonObject<T>(value: string): {
  parsed: T | null
  validJson: boolean
} {
  try {
    return {
      parsed: extractJsonObject<T>(value),
      validJson: true,
    }
  } catch {
    return {
      parsed: null,
      validJson: false,
    }
  }
}

function supportsCustomTemperature(model: string) {
  // gpt-5* models currently only accept the default temperature value.
  return !/^gpt-5/i.test(model)
}

function buildStorePrompt(args: {
  categories: CategoryCandidate[]
  menuGroups: MenuGroupPayload[]
  menus: MenuPayload[]
  store: StorePayload
}) {
  const compact = buildCompactStoreCategorizationPayload({
    menuGroups: takeTop(args.menuGroups, 8),
    menus: takeTop(args.menus, 12),
    store: args.store,
  })
  const categoryIndex = buildCompactCategoryIndex(args.categories)

  return [
    'You classify a Japanese venue into store taxonomy slugs.',
    'Return strict JSON with shape: {"category_indexes": number[], "confidence": number, "reasoning_summary": string}.',
    'Select 1 to 3 slugs only.',
    'Use the store genres as the primary signal.',
    'Weighting rule: genres are 5/10 of the decision weight; all remaining signals together are the other 5/10.',
    'If genres strongly imply a taxonomy branch, prefer that branch unless the other evidence clearly contradicts it.',
    'Prefer the most specific valid slug, but include its broad parent only when it materially helps.',
    'Do not invent indexes outside the candidate list.',
    'Candidate list format: index|slug|label|path_without_root.',
    'Compact input schema:',
    '  s=[store_name, genres, descript, sub_descript, summary, price_range, avg_price]',
    '  g=[menu_group_name, ...]',
    '  m=[[title, description, price_text, type(f|d|p|i)], ...]',
    '',
    `Input JSON: ${JSON.stringify(compact)}`,
    `Candidates:\n${categoryIndex.lines}`,
  ].join('\n')
}

function buildStoreLocationPrompt(args: {
  categories: CategoryCandidate[]
  store: StorePayload
}) {
  const compact = buildCompactStoreLocationCategorizationPayload({
    store: args.store,
  })
  const categoryIndex = buildCompactCategoryIndex(args.categories)

  return [
    'You classify a Japanese venue into location taxonomy slugs.',
    'Return strict JSON with shape: {"category_indexes": number[], "confidence": number, "reasoning_summary": string}.',
    'Select 1 to 6 slugs only.',
    'Use the address as the primary signal. Use store description or summary only as weak supporting context.',
    'Prefer the most specific valid location slug that is directly supported by the address.',
    'If a specific neighborhood slug is selected, broader parent area slugs may also be included when helpful.',
    'Do not invent indexes outside the candidate list.',
    'Candidate list format: index|slug|label|path_without_root.',
    'Compact input schema:',
    '  s=[store_name, address_ja_compact, descript, sub_descript, summary, genres[]]',
    '',
    `Input JSON: ${JSON.stringify(compact)}`,
    `Candidates:\n${categoryIndex.lines}`,
  ].join('\n')
}

function buildMenuPrompt(args: {
  categories: CategoryCandidate[]
  menuGroups: MenuGroupPayload[]
  menus: MenuPayload[]
  store: StorePayload
}) {
  const compact = buildCompactMenuCategorizationPayload({
    menuGroups: args.menuGroups,
    menus: args.menus,
  })
  const foodCategories = args.categories.filter(
    (category) => category.slug === 'food' || category.slug.startsWith('food_'),
  )
  const drinkCategories = args.categories.filter(
    (category) =>
      category.slug === 'drink' || category.slug.startsWith('drink_'),
  )
  const foodIndex = compact.needsFoodPool
    ? buildCompactCategoryIndex(foodCategories)
    : null
  const drinkIndex = compact.needsDrinkPool
    ? buildCompactCategoryIndex(drinkCategories)
    : null
  const poolSections = [
    foodIndex ? `Food candidates:\n${foodIndex.lines}` : null,
    drinkIndex ? `Drink candidates:\n${drinkIndex.lines}` : null,
  ]
    .filter((value): value is string => Boolean(value))
    .join('\n')

  return [
    'You classify restaurant menu items into either food or drink taxonomy slugs.',
    'Return strict JSON with shape: {"items":[{"menu_key": string, "menu_kind":"food"|"drink"|"unknown", "category_indexes": number[], "confidence": number, "reasoning_summary": string}]}.',
    'For menu_kind="food", choose only from the food candidate index.',
    'For menu_kind="drink", choose only from the drink candidate index.',
    'Use 0 to 4 category indexes per menu. Prefer specificity, but do not invent indexes.',
    'Compact input schema: items=[[menu_key, guessed_pool(f|d|u), group_name, title, description, price_text, type(f|d|p|i)], ...]',
    '',
    `Store name: ${localizedJa(args.store.name)}`,
    `Store summary: ${localizedJa(args.store.summary)}`,
    `Items JSON: ${JSON.stringify(compact.items)}`,
    poolSections,
  ].join('\n')
}

function buildCategorizationBundlePrompt(args: {
  categories: CategoryCandidate[]
  locationCategories: CategoryCandidate[]
  menuGroups: MenuGroupPayload[]
  menus: MenuPayload[]
  store: StorePayload
}) {
  const storeCompact = buildCompactStoreCategorizationPayload({
    menuGroups: takeTop(args.menuGroups, 8),
    menus: takeTop(args.menus, 12),
    store: args.store,
  })
  const locationCompact = buildCompactStoreLocationCategorizationPayload({
    store: args.store,
  })
  const menuCompact = buildCompactMenuCategorizationPayload({
    menuGroups: args.menuGroups,
    menus: args.menus,
  })
  const storeCategoryIndex = buildCompactCategoryIndex(args.categories)
  const locationCategoryIndex = buildCompactCategoryIndex(args.locationCategories)
  const foodCategories = args.categories.filter(
    (category) => category.slug === 'food' || category.slug.startsWith('food_'),
  )
  const drinkCategories = args.categories.filter(
    (category) =>
      category.slug === 'drink' || category.slug.startsWith('drink_'),
  )
  const foodIndex = menuCompact.needsFoodPool
    ? buildCompactCategoryIndex(foodCategories)
    : null
  const drinkIndex = menuCompact.needsDrinkPool
    ? buildCompactCategoryIndex(drinkCategories)
    : null
  const poolSections = [
    foodIndex ? `Food candidates:\n${foodIndex.lines}` : null,
    drinkIndex ? `Drink candidates:\n${drinkIndex.lines}` : null,
  ]
    .filter((value): value is string => Boolean(value))
    .join('\n')

  return [
    'You classify a Japanese venue once and return all taxonomy outputs in one strict JSON object.',
    'Return strict JSON only with shape: {"store_categories":{"category_indexes": number[], "confidence": number, "reasoning_summary": string}, "store_location_categories":{"category_indexes": number[], "confidence": number, "reasoning_summary": string}, "menu_categories":{"items":[{"menu_key": string, "menu_kind":"food"|"drink"|"unknown", "category_indexes": number[], "confidence": number, "reasoning_summary": string}]}}.',
    'Do not add extra keys.',
    'Do not perform menu type review here.',
    'Use the store genres as the primary signal for store categories.',
    'Use the address as the primary signal for location categories.',
    'Use the menu text and the provided menu type only as weak classification signals for menu categories.',
    'Select only from the candidate lists and do not invent indexes outside them.',
    'Store candidate list format: index|slug|label|path_without_root.',
    'Location candidate list format: index|slug|label|path_without_root.',
    'Menu category candidates are split by food and drink pools when needed.',
    'For each block, always return category_indexes as an array, confidence as a number or null, and reasoning_summary as a string or null.',
    '',
    `Store input JSON: ${JSON.stringify(storeCompact)}`,
    `Location input JSON: ${JSON.stringify(locationCompact)}`,
    `Menu items JSON: ${JSON.stringify(menuCompact.items)}`,
    `Store candidates:\n${storeCategoryIndex.lines}`,
    `Location candidates:\n${locationCategoryIndex.lines}`,
    poolSections,
  ].join('\n')
}

export class CategorizationService {
  constructor(
    private readonly client: LLMClient,
    private readonly model: string,
  ) {}

  async categorizeStore(args: {
    categories: CategoryCandidate[]
    menuGroups: MenuGroupPayload[]
    menus: MenuPayload[]
    store: StorePayload
  }) {
    const categoryIndex = buildCompactCategoryIndex(args.categories)
    console.log('[categorization] store taxonomy request started', {
      categories: args.categories.length,
      menuGroups: args.menuGroups.length,
      menus: args.menus.length,
    })
    const content = await this.client.createChatCompletion({
      messages: [
        {
          content: 'You are a precise taxonomy classifier. Output JSON only.',
          role: 'system',
        },
        {
          content: buildStorePrompt(args),
          role: 'user',
        },
      ],
      model: this.model,
      ...(supportsCustomTemperature(this.model) ? { temperature: 0 } : {}),
    })
    console.log('[categorization] store taxonomy request completed', {
      categories: args.categories.length,
      menuGroups: args.menuGroups.length,
      menus: args.menus.length,
    })

    const allowedSlugs = new Set(
      args.categories.map((category) => category.slug),
    )
    const parsed = extractJsonObject<{
      categories?: unknown
      category_indexes?: unknown
      confidence?: unknown
      reasoning_summary?: unknown
    }>(content)

    return {
      categories: normalizeCategorySelection({
        allowedSlugs,
        maxCount: 3,
        slugByIndex: categoryIndex.slugByIndex,
        value: parsed.category_indexes ?? parsed.categories,
      }),
      confidence:
        typeof parsed.confidence === 'number' ? parsed.confidence : null,
      reasoning_summary:
        typeof parsed.reasoning_summary === 'string'
          ? parsed.reasoning_summary.trim()
          : null,
    }
  }

  async categorizeStoreBundle(args: {
    categories: CategoryCandidate[]
    locationCategories: CategoryCandidate[]
    menuGroups: MenuGroupPayload[]
    menus: MenuPayload[]
    store: StorePayload
  }): Promise<CategorizationBatchOutput> {
    const storeCategoryIndex = buildCompactCategoryIndex(args.categories)
    const locationCategoryIndex = buildCompactCategoryIndex(args.locationCategories)
    const menuCompact = buildCompactMenuCategorizationPayload({
      menuGroups: args.menuGroups,
      menus: args.menus,
    })
    const foodCategories = args.categories.filter(
      (category) =>
        category.slug === 'food' || category.slug.startsWith('food_'),
    )
    const drinkCategories = args.categories.filter(
      (category) =>
        category.slug === 'drink' || category.slug.startsWith('drink_'),
    )
    const foodIndex = menuCompact.needsFoodPool
      ? buildCompactCategoryIndex(foodCategories)
      : null
    const drinkIndex = menuCompact.needsDrinkPool
      ? buildCompactCategoryIndex(drinkCategories)
      : null

    console.log('[categorization] taxonomy bundle request started', {
      categories: args.categories.length,
      menuGroups: args.menuGroups.length,
      menus: args.menus.length,
    })

    const response = await this.client.createChatCompletion({
      messages: [
        {
          content:
            'You are a precise taxonomy classifier. Output strict JSON only.',
          role: 'system',
        },
        {
          content: buildCategorizationBundlePrompt(args),
          role: 'user',
        },
      ],
      model: this.model,
      ...(supportsCustomTemperature(this.model) ? { temperature: 0 } : {}),
    })

    console.log('[categorization] taxonomy bundle request completed', {
      categories: args.categories.length,
      menuGroups: args.menuGroups.length,
      menus: args.menus.length,
    })

    const allowedSlugs = new Set(
      args.categories.map((category) => category.slug),
    )
    const allowedLocationSlugs = new Set(
      args.locationCategories.map((category) => category.slug),
    )
    const parsed = safeExtractJsonObject<{
      menu_categories?: { items?: unknown }
      store_categories?: {
        category_indexes?: unknown
        categories?: unknown
        confidence?: unknown
        reasoning_summary?: unknown
      }
      store_location_categories?: {
        category_indexes?: unknown
        categories?: unknown
        confidence?: unknown
        reasoning_summary?: unknown
      }
    }>(response)

    const storeParsed = parsed.parsed?.store_categories
    const locationParsed = parsed.parsed?.store_location_categories
    const menuItems = Array.isArray(parsed.parsed?.menu_categories?.items)
      ? parsed.parsed?.menu_categories?.items ?? []
      : []

    const menuCategories: MenuCategorizationItem[] = []
    for (const item of menuItems) {
      if (!item || typeof item !== 'object') continue
      const row = item as Record<string, unknown>
      const menuKey =
        typeof row.menu_key === 'string' ? row.menu_key.trim() : ''
      const menuKind =
        row.menu_kind === 'food' ||
        row.menu_kind === 'drink' ||
        row.menu_kind === 'unknown'
          ? row.menu_kind
          : 'unknown'

      if (!menuKey) continue

      menuCategories.push({
        categories: normalizeCategorySelection({
          allowedSlugs,
          maxCount: 4,
          slugByIndex:
            menuKind === 'drink'
              ? (drinkIndex?.slugByIndex ?? new Map<number, string>())
              : (foodIndex?.slugByIndex ?? new Map<number, string>()),
          value: row.category_indexes ?? row.categories,
        }),
        confidence: typeof row.confidence === 'number' ? row.confidence : null,
        menu_key: menuKey,
        menu_kind: menuKind,
        reasoning_summary:
          typeof row.reasoning_summary === 'string'
            ? row.reasoning_summary.trim()
            : null,
      })
    }

    return {
      menu_categories: menuCategories,
      raw_response: parsed.validJson ? null : response,
      store_categories: {
        categories: normalizeCategorySelection({
          allowedSlugs,
          maxCount: 3,
          slugByIndex: storeCategoryIndex.slugByIndex,
          value:
            storeParsed?.category_indexes ?? storeParsed?.categories ?? [],
        }),
        confidence:
          typeof storeParsed?.confidence === 'number'
            ? storeParsed.confidence
            : null,
        reasoning_summary:
          typeof storeParsed?.reasoning_summary === 'string'
            ? storeParsed.reasoning_summary.trim()
            : null,
      },
      store_location_categories: {
        categories: normalizeCategorySelection({
          allowedSlugs: allowedLocationSlugs,
          maxCount: 6,
          slugByIndex: locationCategoryIndex.slugByIndex,
          value:
            locationParsed?.category_indexes ?? locationParsed?.categories ?? [],
        }),
        confidence:
          typeof locationParsed?.confidence === 'number'
            ? locationParsed.confidence
            : null,
        reasoning_summary:
          typeof locationParsed?.reasoning_summary === 'string'
            ? locationParsed.reasoning_summary.trim()
            : null,
      },
      valid_json: parsed.validJson,
    }
  }

  async categorizeMenus(args: {
    categories: CategoryCandidate[]
    menuGroups: MenuGroupPayload[]
    menus: MenuPayload[]
    store: StorePayload
  }): Promise<MenuCategorizationItem[]> {
    if (args.menus.length === 0) return []

    const foodCategories = args.categories.filter(
      (category) =>
        category.slug === 'food' || category.slug.startsWith('food_'),
    )
    const drinkCategories = args.categories.filter(
      (category) =>
        category.slug === 'drink' || category.slug.startsWith('drink_'),
    )
    const foodIndex = buildCompactCategoryIndex(foodCategories)
    const drinkIndex = buildCompactCategoryIndex(drinkCategories)

    const content = await this.client.createChatCompletion({
      messages: [
        {
          content:
            'You are a precise menu taxonomy classifier. Output JSON only.',
          role: 'system',
        },
        {
          content: buildMenuPrompt(args),
          role: 'user',
        },
      ],
      model: this.model,
      ...(supportsCustomTemperature(this.model) ? { temperature: 0 } : {}),
    })

    const allowedSlugs = new Set(
      args.categories.map((category) => category.slug),
    )
    const parsed = extractJsonObject<{ items?: unknown }>(content)
    const items = Array.isArray(parsed.items) ? parsed.items : []

    const results: MenuCategorizationItem[] = []

    for (const item of items) {
      if (!item || typeof item !== 'object') continue
      const row = item as Record<string, unknown>
      const menuKey =
        typeof row.menu_key === 'string' ? row.menu_key.trim() : ''
      const menuKind =
        row.menu_kind === 'food' ||
        row.menu_kind === 'drink' ||
        row.menu_kind === 'unknown'
          ? row.menu_kind
          : 'unknown'

      if (!menuKey) continue

      results.push({
        categories: normalizeCategorySelection({
          allowedSlugs,
          maxCount: 4,
          slugByIndex:
            menuKind === 'drink'
              ? drinkIndex.slugByIndex
              : foodIndex.slugByIndex,
          value: row.category_indexes ?? row.categories,
        }),
        confidence: typeof row.confidence === 'number' ? row.confidence : null,
        menu_key: menuKey,
        menu_kind: menuKind,
        reasoning_summary:
          typeof row.reasoning_summary === 'string'
            ? row.reasoning_summary.trim()
            : null,
      })
    }

    return results
  }

  async categorizeStoreLocations(args: {
    categories: CategoryCandidate[]
    store: StorePayload
  }) {
    const categoryIndex = buildCompactCategoryIndex(args.categories)
    const content = await this.client.createChatCompletion({
      messages: [
        {
          content:
            'You are a precise location taxonomy classifier. Output JSON only.',
          role: 'system',
        },
        {
          content: buildStoreLocationPrompt(args),
          role: 'user',
        },
      ],
      model: this.model,
      ...(supportsCustomTemperature(this.model) ? { temperature: 0 } : {}),
    })

    const allowedSlugs = new Set(
      args.categories.map((category) => category.slug),
    )
    const parsed = extractJsonObject<{
      categories?: unknown
      category_indexes?: unknown
      confidence?: unknown
      reasoning_summary?: unknown
    }>(content)

    return {
      categories: normalizeCategorySelection({
        allowedSlugs,
        maxCount: 6,
        slugByIndex: categoryIndex.slugByIndex,
        value: parsed.category_indexes ?? parsed.categories,
      }),
      confidence:
        typeof parsed.confidence === 'number' ? parsed.confidence : null,
      reasoning_summary:
        typeof parsed.reasoning_summary === 'string'
          ? parsed.reasoning_summary.trim()
          : null,
    }
  }

  categorizeSeats(
    seats: Array<{ key: string; type?: string | null }>,
  ): SeatCategorizationItem[] {
    const slugByType: Record<string, string | null> = {
      Separation: null,
      booking: null,
      counter: 'seat_counter',
      digging_kotatsu: 'seat_digging_kotatsu',
      private_room: 'seat_private_room',
      room: 'seat_room',
      semi_private_room: 'seat_semi_private_room',
      stand_bar: 'seat_stand_bar',
      table: 'seat_table',
      terrace: 'seat_terrace',
    }

    return seats.map((seat) => {
      const slug = seat.type ? (slugByType[seat.type] ?? null) : null
      return {
        categories: slug ? [slug] : [],
        reasoning_summary: slug
          ? 'Assigned deterministically from normalized seat.type.'
          : 'No deterministic seat category mapping for this seat.type.',
        seat_key: seat.key,
      }
    })
  }
}
