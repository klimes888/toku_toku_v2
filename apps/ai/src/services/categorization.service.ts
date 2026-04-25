import type { LLMClient } from '@repo/ai'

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

function normalizeSlugList(value: unknown, allowedSlugs: Set<string>, maxCount: number) {
  if (!Array.isArray(value)) return []
  const unique = new Set<string>()

  for (const item of value) {
    const slug = typeof item === 'string' ? item.trim() : ''
    if (!slug || !allowedSlugs.has(slug) || unique.has(slug)) continue
    unique.add(slug)
    if (unique.size >= maxCount) break
  }

  return Array.from(unique)
}

function buildStorePrompt(args: {
  categories: CategoryCandidate[]
  menuGroups: MenuGroupPayload[]
  menus: MenuPayload[]
  store: StorePayload
}) {
  const representativeMenus = takeTop(args.menus, 12).map((menu) => ({
    description: localizedJa(menu.description),
    price_text: asText(menu.price_text ?? ''),
    title: localizedJa(menu.title),
    type: menu.type,
  }))

  const menuGroups = takeTop(args.menuGroups, 8).map((group) => localizedJa(group.name)).filter(Boolean)

  return [
    'You classify a Japanese venue into store taxonomy slugs.',
    'Return strict JSON with shape: {"categories": string[], "confidence": number, "reasoning_summary": string}.',
    'Select 1 to 3 slugs only.',
    'Prefer the most specific valid slug, but include its broad parent only when it materially helps.',
    'Do not invent slugs outside the candidate list.',
    '',
    `Store name: ${localizedJa(args.store.name)}`,
    `Description: ${localizedJa(args.store.descript)}`,
    `Sub description: ${localizedJa(args.store.sub_descript)}`,
    `Summary: ${localizedJa(args.store.summary)}`,
    `Price range: ${asText(args.store.price_avg ?? '')}`,
    `Representative menu groups: ${menuGroups.join(', ')}`,
    `Representative menus JSON: ${JSON.stringify(representativeMenus)}`,
    '',
    `Candidate slugs JSON: ${JSON.stringify(args.categories)}`,
  ].join('\n')
}

function buildMenuPrompt(args: {
  categories: CategoryCandidate[]
  menuGroups: MenuGroupPayload[]
  menus: MenuPayload[]
  store: StorePayload
}) {
  const groupNameByKey = new Map(args.menuGroups.map((group) => [group.key, localizedJa(group.name)]))

  const menuInputs = args.menus.map((menu) => ({
    description: localizedJa(menu.description),
    group: menu.group_key ? groupNameByKey.get(menu.group_key) ?? '' : '',
    key: menu.key,
    price_text: asText(menu.price_text ?? ''),
    title: localizedJa(menu.title),
    type: menu.type,
  }))

  return [
    'You classify restaurant menu items into either food or drink taxonomy slugs.',
    'Return strict JSON with shape: {"items":[{"menu_key": string, "menu_kind":"food"|"drink"|"unknown", "categories": string[], "confidence": number, "reasoning_summary": string}]}.',
    'For menu_kind="food", choose only from food_* descendants or "food".',
    'For menu_kind="drink", choose only from drink_* descendants or "drink".',
    'Use 0 to 4 slugs per menu. Prefer specificity, but do not invent slugs.',
    '',
    `Store name: ${localizedJa(args.store.name)}`,
    `Store summary: ${localizedJa(args.store.summary)}`,
    `Candidate slugs JSON: ${JSON.stringify(args.categories)}`,
    `Menus JSON: ${JSON.stringify(menuInputs)}`,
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
      temperature: 0,
    })

    const allowedSlugs = new Set(args.categories.map((category) => category.slug))
    const parsed = extractJsonObject<{ categories?: unknown; confidence?: unknown; reasoning_summary?: unknown }>(content)

    return {
      categories: normalizeSlugList(parsed.categories, allowedSlugs, 3),
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : null,
      reasoning_summary:
        typeof parsed.reasoning_summary === 'string' ? parsed.reasoning_summary.trim() : null,
    }
  }

  async categorizeMenus(args: {
    categories: CategoryCandidate[]
    menuGroups: MenuGroupPayload[]
    menus: MenuPayload[]
    store: StorePayload
  }): Promise<MenuCategorizationItem[]> {
    if (args.menus.length === 0) return []

    const content = await this.client.createChatCompletion({
      messages: [
        {
          content: 'You are a precise menu taxonomy classifier. Output JSON only.',
          role: 'system',
        },
        {
          content: buildMenuPrompt(args),
          role: 'user',
        },
      ],
      model: this.model,
      temperature: 0,
    })

    const allowedSlugs = new Set(args.categories.map((category) => category.slug))
    const parsed = extractJsonObject<{ items?: unknown }>(content)
    const items = Array.isArray(parsed.items) ? parsed.items : []

    const results: MenuCategorizationItem[] = []

    for (const item of items) {
      if (!item || typeof item !== 'object') continue
      const row = item as Record<string, unknown>
      const menuKey = typeof row.menu_key === 'string' ? row.menu_key.trim() : ''
      const menuKind =
        row.menu_kind === 'food' || row.menu_kind === 'drink' || row.menu_kind === 'unknown'
          ? row.menu_kind
          : 'unknown'

      if (!menuKey) continue

      results.push({
        categories: normalizeSlugList(row.categories, allowedSlugs, 4),
        confidence: typeof row.confidence === 'number' ? row.confidence : null,
        menu_key: menuKey,
        menu_kind: menuKind,
        reasoning_summary:
          typeof row.reasoning_summary === 'string' ? row.reasoning_summary.trim() : null,
      })
    }

    return results
  }

  categorizeSeats(seats: Array<{ key: string; type?: string | null }>): SeatCategorizationItem[] {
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
      const slug = seat.type ? slugByType[seat.type] ?? null : null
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
