import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getPayload } from 'payload'

import { loadMergedStoreSeedUnits } from '@/lib/importers/stores'

type ExistingStoreDoc = {
  categories?: unknown
  id: number | string
  location_categories?: unknown
  slug?: string | null
  tabelog_store_id?: string | null
  tenant_id?: string | null
}

type ExistingMenuGroupDoc = {
  id: number | string
  slug?: string | null
}

type ExistingMenuDoc = {
  categories?: unknown
  group?: unknown
  id: number | string
  order?: number | null
  price_text?: string | null
  present_title?: string | null
  slug?: string | null
  title?: unknown
  type?: unknown
}

type ExistingSeatDoc = {
  categories?: unknown
  id: number | string
  type?: unknown
}

type RewrittenLocalizedText = {
  en?: string | null
  ja?: string | null
  ko?: string | null
  source_ja?: string | null
}

type CategorizationMenusAiOutput = {
  menus?: Array<{
    currency?: string | null
    description?: RewrittenLocalizedText | null
    group_key?: string | null
    is_signature?: boolean | null
    key: string
    order: number
    price_amount?: number | null
    price_note?: string | null
    price_text?: string | null
    source_type?: 'food' | 'party' | 'drink' | 'info' | null
    thumbnail_url?: string | null
    title?: RewrittenLocalizedText | null
    title_has_price?: boolean | null
    type: 'food' | 'party' | 'drink' | 'info'
    type_reasoning?: string | null
  }>
  meta?: Record<string, unknown> | null
  store_ref?: { tabelog_store_id?: string | null; store_id?: string | null } | null
}

type CategorizationMenuGroupsAiOutput = {
  menu_groups?: Array<{
    description?: RewrittenLocalizedText | null
    key: string
    name?: RewrittenLocalizedText | null
    order?: number | null
    slug?: string | null
  }>
  meta?: Record<string, unknown> | null
  store_ref?: { tabelog_store_id?: string | null; store_id?: string | null } | null
}

function normalizeText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text || null
}

function toLocalizedText(value: RewrittenLocalizedText | null | undefined) {
  return {
    en: normalizeText(value?.en) ?? '',
    ja: normalizeText(value?.ja) ?? '',
    ko: normalizeText(value?.ko) ?? '',
  }
}

function normalizeMenuType(
  value: unknown,
): 'food' | 'party' | 'drink' | 'info' {
  if (value === 'info') return 'info'
  if (value === 'party') return 'party'
  if (value === 'drink') return 'drink'
  return 'food'
}

function getLocalizedJaText(value: unknown): string | null {
  if (!value || typeof value !== 'object' || !('ja' in value)) {
    return null
  }

  return normalizeText((value as { ja?: unknown }).ja)
}

function getRelationshipID(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }

  if (!value || typeof value !== 'object' || !('id' in value)) {
    return null
  }

  const id = (value as { id?: unknown }).id
  if (typeof id === 'number' && Number.isFinite(id)) {
    return id
  }

  if (typeof id === 'string' && /^\d+$/.test(id)) {
    return Number(id)
  }

  return null
}

function getRelationshipIDs(value: unknown): number[] {
  if (!Array.isArray(value)) {
    const id = getRelationshipID(value)
    return id == null ? [] : [id]
  }

  return value
    .map((entry) => getRelationshipID(entry))
    .filter((id): id is number => id != null)
}

function areRelationshipIdArraysEqual(left: number[], right: number[]): boolean {
  if (left.length !== right.length) return false
  return left.every((value, index) => String(value) === String(right[index]))
}

function buildMenuMatchKey({
  groupId,
  order,
  priceText,
  title,
  type,
}: {
  groupId: number | null
  order: number | null
  priceText: string | null
  title: string | null
  type: 'food' | 'party' | 'drink' | 'info'
}): string {
  return [
    type,
    title ?? '',
    priceText ?? '',
    String(order ?? ''),
    String(groupId ?? ''),
  ].join('::')
}

function shiftExistingMenu(
  buckets: Map<string, ExistingMenuDoc[]>,
  key: string,
): ExistingMenuDoc | null {
  const bucket = buckets.get(key)
  if (!bucket || bucket.length === 0) {
    return null
  }

  const [current, ...rest] = bucket
  buckets.set(key, rest)
  return current ?? null
}

function buildSeatMatchKey(seat: ExistingSeatDoc) {
  return normalizeText(seat.type) ?? ''
}

function shiftExistingSeat(
  buckets: Map<string, ExistingSeatDoc[]>,
  key: string,
): ExistingSeatDoc | null {
  const bucket = buckets.get(key)
  if (!bucket || bucket.length === 0) {
    return null
  }

  const [current, ...rest] = bucket
  buckets.set(key, rest)
  return current ?? null
}

function resolveCategoryIds(
  slugs: string[],
  map: Map<string, number>,
): number[] {
  const nextIds: number[] = []
  for (const slug of slugs) {
    const id = map.get(slug)
    if (id != null) {
      nextIds.push(id)
    }
  }

  return Array.from(new Set(nextIds))
}

function extractMenuKeyFromSlug(slug?: string | null): string | null {
  const normalized = normalizeText(slug)
  if (!normalized) return null
  const parts = normalized.split('-')
  if (parts.length < 2) return null
  return parts[parts.length - 1] ?? null
}

function findExistingMenuByKey(
  docs: ExistingMenuDoc[],
  menuKey: string,
): ExistingMenuDoc | null {
  const exact = docs.find((doc) => {
    const slug = normalizeText(doc.slug)
    return slug ? slug.endsWith(`-${menuKey}`) : false
  })
  return exact ?? null
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const content = await readFile(filePath, 'utf-8')
    return JSON.parse(content) as T
  } catch {
    return fallback
  }
}

async function resolveLatestRunDir(rootDir: string) {
  const { readdir } = await import('node:fs/promises')
  const entries = await readdir(rootDir, { withFileTypes: true })
  const datedDirs = entries
    .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
    .map((entry) => entry.name)
    .sort()
  const latest = datedDirs[datedDirs.length - 1]
  return latest ? path.join(rootDir, latest) : rootDir
}

function parseArgs(argv: string[]) {
  const args: { runId?: string } = {}
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--run-id') {
      const next = argv[i + 1]
      if (!next) throw new Error('Missing value for --run-id')
      args.runId = next
      i += 1
      continue
    }
    throw new Error(`Unknown arg: ${arg}`)
  }
  return args
}

async function loadEnvIfMissing(repoRoot: string) {
  if (process.env.PAYLOAD_SECRET) return

  const envPath = path.join(repoRoot, 'apps/server/.env.development')
  try {
    const raw = await readFile(envPath, 'utf-8')
    for (const line of raw.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eq = trimmed.indexOf('=')
      if (eq === -1) continue
      const key = trimmed.slice(0, eq).trim()
      let value = trimmed.slice(eq + 1).trim()
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1)
      }
      if (key && process.env[key] == null) {
        process.env[key] = value
      }
    }
  } catch {
    // ignore
  }
}

async function loadCategoryMap(
  payload: any,
  collection: 'categories' | 'location-categories',
  slugs: string[],
): Promise<Map<string, number>> {
  const uniqueSlugs = Array.from(new Set(slugs)).filter(Boolean)
  if (uniqueSlugs.length === 0) {
    return new Map()
  }

  const result = await payload.find({
    collection,
    depth: 0,
    limit: uniqueSlugs.length,
    overrideAccess: true,
    pagination: false,
    where: {
      slug: {
        in: uniqueSlugs,
      },
    },
  })

  const docs = (result.docs as Array<{
    id: number | string
    slug?: string | null
  }>)
    .map((doc) => ({
      id:
        typeof doc.id === 'number'
          ? doc.id
          : /^\d+$/.test(String(doc.id))
            ? Number(doc.id)
            : null,
      slug: normalizeText(doc.slug),
    }))
    .filter(
      (doc): doc is { id: number; slug: string } =>
        doc.id != null && Boolean(doc.slug),
    )

  return new Map(docs.map((doc) => [doc.slug, doc.id]))
}

async function loadExistingStores(
  payload: any,
  units: Awaited<ReturnType<typeof loadMergedStoreSeedUnits>>,
): Promise<{
  bySlug: Map<string, ExistingStoreDoc>
  byTabelogStoreId: Map<string, ExistingStoreDoc>
}> {
  const tabelogStoreIds = units
    .map((unit) => normalizeText(unit.store.tabelogStoreId))
    .filter((value): value is string => Boolean(value))
  const slugs = units
    .map((unit) => normalizeText(unit.store.slug))
    .filter((value): value is string => Boolean(value))

  const result = await payload.find({
    collection: 'stores',
    depth: 0,
    limit: Math.max(tabelogStoreIds.length + slugs.length, 1),
    overrideAccess: true,
    pagination: false,
    where: {
      or: [
        {
          tabelog_store_id: {
            in: tabelogStoreIds.length > 0 ? tabelogStoreIds : ['__none__'],
          },
        },
        {
          slug: {
            in: slugs.length > 0 ? slugs : ['__none__'],
          },
        },
      ],
    },
  })

  const bySlug = new Map<string, ExistingStoreDoc>()
  const byTabelogStoreId = new Map<string, ExistingStoreDoc>()

  for (const doc of result.docs as ExistingStoreDoc[]) {
    const id = typeof doc.id === 'number' ? doc.id : Number(doc.id)
    if (!Number.isFinite(id)) continue

    const normalizedDoc: ExistingStoreDoc = {
      ...(doc as ExistingStoreDoc),
      id,
      slug: normalizeText(doc.slug),
      tabelog_store_id: normalizeText(doc.tabelog_store_id),
      tenant_id: normalizeText(doc.tenant_id),
    }

    if (normalizedDoc.slug) {
      bySlug.set(normalizedDoc.slug, normalizedDoc)
    }

    if (normalizedDoc.tabelog_store_id) {
      byTabelogStoreId.set(normalizedDoc.tabelog_store_id, normalizedDoc)
    }
  }

  return {
    bySlug,
    byTabelogStoreId,
  }
}

async function loadExistingMenuGroupsForStore(
  payload: any,
  storeId: number,
): Promise<Map<string, number>> {
  const result = await payload.find({
    collection: 'menu-groups',
    depth: 0,
    limit: 1000,
    overrideAccess: true,
    pagination: false,
    where: {
      store: {
        equals: storeId,
      },
    },
  })

  const docs = (result.docs as ExistingMenuGroupDoc[])
    .map((doc) => ({
      id:
        typeof doc.id === 'number'
          ? doc.id
          : /^\d+$/.test(String(doc.id))
            ? Number(doc.id)
            : null,
      slug: normalizeText(doc.slug),
    }))
    .filter(
      (doc): doc is { id: number; slug: string } =>
        doc.id != null && Boolean(doc.slug),
    )

  return new Map(docs.map((doc) => [doc.slug, doc.id]))
}

async function loadExistingMenusForStore(
  payload: any,
  storeId: number,
): Promise<ExistingMenuDoc[]> {
  const result = await payload.find({
    collection: 'menus',
    depth: 0,
    limit: 1000,
    overrideAccess: true,
    pagination: false,
    where: {
      store: {
        equals: storeId,
      },
    },
  })

  return result.docs as ExistingMenuDoc[]
}

async function loadExistingSeatsForStore(
  payload: any,
  storeId: number,
): Promise<ExistingSeatDoc[]> {
  const result = await payload.find({
    collection: 'seats',
    depth: 0,
    limit: 1000,
    overrideAccess: true,
    pagination: false,
    where: {
      store: {
        equals: storeId,
      },
    },
  })

  return result.docs as ExistingSeatDoc[]
}

async function main() {
  const { runId } = parseArgs(process.argv.slice(2))

  const filename = fileURLToPath(import.meta.url)
  const dirname = path.dirname(filename)
  const repoRoot = path.resolve(dirname, '../../../..')
  const categorizationRoot = path.join(repoRoot, 'apps/ai/outputs/categorization')
  const runDir = runId
    ? path.join(categorizationRoot, runId)
    : await resolveLatestRunDir(categorizationRoot)

  await loadEnvIfMissing(repoRoot)
  if (!process.env.PAYLOAD_SECRET) {
    throw new Error(
      'Missing PAYLOAD_SECRET. Ensure apps/server/.env.development is present or export PAYLOAD_SECRET before running.',
    )
  }

  const { default: config } = await import('../payload.config')
  const payload = await getPayload({ config })
  const units = await loadMergedStoreSeedUnits({
    paths: {
      aiCategorizationRoot: runDir,
      aiTranslationRoot: runDir,
    },
  })

  if (units.length === 0) {
    throw new Error(`No merged store units found under ${runDir}`)
  }

  const storeCategoryMap = await loadCategoryMap(
    payload,
    'categories',
    units.flatMap((unit) => unit.store.categories),
  )
  const locationCategoryMap = await loadCategoryMap(
    payload,
    'location-categories',
    units.flatMap((unit) => unit.store.locationCategories),
  )

  const existingStores = await loadExistingStores(payload, units)

  let storesUpdated = 0
  let menusUpdated = 0
  let seatsUpdated = 0
  let skippedStores = 0
  let skippedMenus = 0
  let skippedSeats = 0

  for (const unit of units) {
    const storeRunDir = path.join(runDir, unit.storeDirName)
    const menusAi = await readJsonFile<CategorizationMenusAiOutput | null>(
      path.join(storeRunDir, 'menus.ai.json'),
      null,
    )
    const menuGroupsAi = await readJsonFile<CategorizationMenuGroupsAiOutput | null>(
      path.join(storeRunDir, 'menu_groups.ai.json'),
      null,
    )

    const tabelogStoreId = normalizeText(unit.store.tabelogStoreId)
    const storeDoc =
      (tabelogStoreId
        ? existingStores.byTabelogStoreId.get(tabelogStoreId)
        : null) ??
      existingStores.bySlug.get(unit.store.slug) ??
      null

    if (!storeDoc) {
      skippedStores += 1
      payload.logger.warn({
        message: 'Skipping categorize merge because store was not found',
        storeDirName: unit.storeDirName,
        tabelog_store_id: tabelogStoreId,
      })
      continue
    }

    const nextStoreCategoryIds = resolveCategoryIds(
      unit.store.categories,
      storeCategoryMap,
    )
    const nextLocationCategoryIds = resolveCategoryIds(
      unit.store.locationCategories,
      locationCategoryMap,
    )

    const currentStoreCategoryIds = getRelationshipIDs(storeDoc.categories)
    const currentLocationCategoryIds = getRelationshipIDs(
      storeDoc.location_categories,
    )

    if (
      !areRelationshipIdArraysEqual(nextStoreCategoryIds, currentStoreCategoryIds) ||
      !areRelationshipIdArraysEqual(
        nextLocationCategoryIds,
        currentLocationCategoryIds,
      )
    ) {
      await payload.update({
        collection: 'stores',
        id: storeDoc.id,
        data: {
          categories: nextStoreCategoryIds,
          location_categories: nextLocationCategoryIds,
        } as any,
        depth: 0,
        overrideAccess: true,
      })

      storesUpdated += 1
    }

    const groupIdBySlug = await loadExistingMenuGroupsForStore(
      payload,
      Number(storeDoc.id),
    )
    const existingMenus = await loadExistingMenusForStore(
      payload,
      Number(storeDoc.id),
    )

    const menuGroupAiItems = menuGroupsAi?.menu_groups ?? []
    for (const item of menuGroupAiItems) {
      const existingMenuGroupId = item.slug ? groupIdBySlug.get(item.slug) ?? null : null
      if (existingMenuGroupId == null) {
        skippedMenus += 1
        continue
      }

      const data = {
        description: toLocalizedText(item.description),
        name: toLocalizedText(item.name),
        present_title:
          normalizeText(item.name?.en) ??
          normalizeText(item.name?.ja) ??
          normalizeText(item.name?.ko) ??
          normalizeText(item.slug) ??
          normalizeText(String(existingMenuGroupId)),
      }

      await payload.update({
        collection: 'menu-groups',
        id: existingMenuGroupId,
        data: data as any,
        depth: 0,
        overrideAccess: true,
      })
      menusUpdated += 1
    }

    const menuAiItems = menusAi?.menus ?? []
    for (const item of menuAiItems) {
      const existingMenu = findExistingMenuByKey(existingMenus, item.key)
      if (!existingMenu) {
        skippedMenus += 1
        continue
      }

      const data = {
        description: toLocalizedText(item.description),
        present_title:
          normalizeText(item.title?.en) ??
          normalizeText(item.title?.ja) ??
          normalizeText(item.title?.ko) ??
          normalizeText(item.title?.source_ja) ??
          normalizeText(existingMenu.present_title) ??
          item.key,
        price_amount: item.price_amount ?? null,
        price_note: normalizeText(item.price_note),
        price_text: normalizeText(item.price_text),
        title: toLocalizedText(item.title),
        type: item.type,
      }

      await payload.update({
        collection: 'menus',
        id: existingMenu.id,
        data: data as any,
        depth: 0,
        overrideAccess: true,
      })
      menusUpdated += 1
    }

    const menuBuckets = new Map<string, ExistingMenuDoc[]>()
    for (const doc of existingMenus) {
      const key = buildMenuMatchKey({
        groupId: getRelationshipID(doc.group),
        order: doc.order ?? null,
        priceText: normalizeText(doc.price_text),
        title: getLocalizedJaText(doc.title),
        type: normalizeMenuType(doc.type),
      })
      menuBuckets.set(key, [...(menuBuckets.get(key) ?? []), doc])
    }

    const groupSlugByKey = new Map(
      unit.menuGroups.map((group) => [group.key, group.slug] as const),
    )

    for (const menu of unit.menus) {
      const groupSlug = menu.groupKey ? groupSlugByKey.get(menu.groupKey) : null
      const groupId = groupSlug ? groupIdBySlug.get(groupSlug) ?? null : null
      const existingMenu = shiftExistingMenu(
        menuBuckets,
        buildMenuMatchKey({
          groupId,
          order: menu.order,
          priceText: menu.priceText,
          title: getLocalizedJaText(menu.title),
          type: menu.type,
        }),
      )

      if (!existingMenu) {
        skippedMenus += 1
        continue
      }

      const nextCategoryIds = resolveCategoryIds(menu.categorySlugs, storeCategoryMap)
      const currentCategoryIds = getRelationshipIDs(existingMenu.categories)
      if (areRelationshipIdArraysEqual(nextCategoryIds, currentCategoryIds)) {
        continue
      }

      await payload.update({
        collection: 'menus',
        id: existingMenu.id,
        data: {
          categories: nextCategoryIds,
        } as any,
        depth: 0,
        overrideAccess: true,
      })
      menusUpdated += 1
    }

    const existingSeats = await loadExistingSeatsForStore(payload, Number(storeDoc.id))
    const seatBuckets = new Map<string, ExistingSeatDoc[]>()
    for (const doc of existingSeats) {
      const key = buildSeatMatchKey(doc)
      seatBuckets.set(key, [...(seatBuckets.get(key) ?? []), doc])
    }

    for (const seat of unit.seats) {
      const existingSeat = shiftExistingSeat(
        seatBuckets,
        normalizeText(seat.type) ?? '',
      )

      if (!existingSeat) {
        skippedSeats += 1
        continue
      }

      const nextCategoryIds = resolveCategoryIds(
        seat.categorySlugs,
        storeCategoryMap,
      )
      const currentCategoryIds = getRelationshipIDs(existingSeat.categories)
      if (areRelationshipIdArraysEqual(nextCategoryIds, currentCategoryIds)) {
        continue
      }

      await payload.update({
        collection: 'seats',
        id: existingSeat.id,
        data: {
          categories: nextCategoryIds,
        } as any,
        depth: 0,
        overrideAccess: true,
      })
      seatsUpdated += 1
    }
  }

  // eslint-disable-next-line no-console
  console.log('[merge-ai-categorize] done', {
    menusUpdated,
    runDir,
    seatsUpdated,
    skippedMenus,
    skippedSeats,
    skippedStores,
    storesUpdated,
    stores: units.length,
  })
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('[merge-ai-categorize] failed', error)
  process.exit(1)
})
