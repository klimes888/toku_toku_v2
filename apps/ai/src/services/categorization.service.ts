import type { LLMClient } from '@repo/ai'

import {
  buildCompactCategoryIndex,
  buildCompactMenuCategorizationPayload,
  buildCompactMenuTypeReviewPayload,
  buildCompactStoreLocationCategorizationPayload,
  buildCompactStoreCategorizationPayload,
  normalizeCategorySelection,
} from './preprocess.service'
import type {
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

  async reviewMenuTypes(args: {
    menuGroups: MenuGroupPayload[]
    menus: MenuPayload[]
  }): Promise<
    Map<
      string,
      {
        hasPriceInTitle: boolean
        normalizedType: MenuPayload['type']
        reasoningSummary: string | null
      }
    >
  > {
    if (args.menus.length === 0) {
      return new Map()
    }

    const compact = buildCompactMenuTypeReviewPayload({
      menuGroups: args.menuGroups,
      menus: args.menus,
    })
    const response = await this.client.createChatCompletion({
      messages: [
        {
          content: 'You are a precise menu type reviewer. Output JSON only.',
          role: 'system',
        },
        {
          content: [
            'Review the menu type for each item.',
            'Return strict JSON with shape: {"items":[{"id": string, "normalized_type":"food"|"party"|"drink"|"info", "has_price_in_title": boolean, "reasoning_summary": string}]}',
            'If the title includes a price expression, set has_price_in_title to true.',
            'Use the title, description, price_text, and group context to judge whether the current type is appropriate.',
            'If the item is informational rather than a dish or drink, choose "info".',
            'Do not invent values outside the allowed type list.',
            '',
            `Items JSON: ${JSON.stringify(compact.items)}`,
          ].join('\n'),
        },
      ],
      model: this.model,
      ...(supportsCustomTemperature(this.model) ? { temperature: 0 } : {}),
    })

    const parsed = extractJsonObject<{
      items?: Array<{
        has_price_in_title?: unknown
        id?: unknown
        normalized_type?: unknown
        reasoning_summary?: unknown
      }>
    }>(response)

    const reviewByKey = new Map<
      string,
      {
        hasPriceInTitle: boolean
        normalizedType: MenuPayload['type']
        reasoningSummary: string | null
      }
    >()

    for (const item of parsed.items ?? []) {
      const id = typeof item?.id === 'string' ? item.id.trim() : ''
      if (!id) continue

      const normalizedType =
        item.normalized_type === 'food' ||
        item.normalized_type === 'party' ||
        item.normalized_type === 'drink' ||
        item.normalized_type === 'info'
          ? item.normalized_type
          : 'food'

      reviewByKey.set(id, {
        hasPriceInTitle: item.has_price_in_title === true,
        normalizedType,
        reasoningSummary:
          typeof item.reasoning_summary === 'string'
            ? item.reasoning_summary.trim()
            : null,
      })
    }

    return reviewByKey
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
