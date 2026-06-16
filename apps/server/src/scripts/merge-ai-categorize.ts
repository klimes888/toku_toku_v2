import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getPayload } from 'payload'

import {
  loadMergedStoreSeedUnits,
} from '@/lib/importers/stores'

type ExistingStoreDoc = {
  categories?: unknown
  id: number | string
  is_izakaya?: boolean | null
  location_categories?: unknown
  slug?: string | null
  tabelog_store_id?: string | null
  tenant_id?: string | null
}

type ExistingMenuGroupDoc = {
  id: number | string
  present_title?: string | null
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

type LocalizedTextLike = {
  en?: string | null
  ja?: string | null
  ko?: string | null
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

type CategorizationMenuCategoriesAiOutput = {
  menu_categories?: Array<{
    categories?: string[] | null
    menu_key: string
    menu_kind?: 'food' | 'party' | 'drink' | 'unknown' | null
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
  }>
  meta?: Record<string, unknown> | null
  store_ref?: { tabelog_store_id?: string | null; store_id?: string | null } | null
}

function normalizeText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text || null
}

function toNumberId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }

  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return Number(value)
  }

  return null
}

function toLocalizedText(value: RewrittenLocalizedText | null | undefined) {
  return {
    en: normalizeText(value?.en) ?? '',
    ja: normalizeText(value?.ja) ?? '',
    ko: normalizeText(value?.ko) ?? '',
  }
}

function mergeLocalizedText(
  base?: LocalizedTextLike | null,
  next?: LocalizedTextLike | null,
) {
  const result = {
    en: normalizeText(base?.en) ?? '',
    ja: normalizeText(base?.ja) ?? '',
    ko: normalizeText(base?.ko) ?? '',
  }

  for (const locale of ['en', 'ja', 'ko'] as const) {
    const value = normalizeText(next?.[locale])
    if (value) {
      result[locale] = value
    }
  }

  return result
}

function buildPresentTitle(
  value: LocalizedTextLike | null | undefined,
  fallback: string,
): string {
  return (
    normalizeText(value?.en) ??
    normalizeText(value?.ja) ??
    normalizeText(value?.ko) ??
    fallback
  )
}

function normalizeSeatType(value: unknown): string {
  switch (value) {
    case 'counter':
    case 'room':
    case 'booking':
    case 'private_room':
    case 'digging_kotatsu':
    case 'stand_bar':
    case 'semi_private_room':
    case 'terrace':
    case 'Separation':
      return value
    default:
      return 'table'
  }
}

function getSeatPresentTitle(type: string): string {
  switch (type) {
    case 'counter':
      return 'Counter'
    case 'room':
      return 'Room'
    case 'booking':
      return 'Book'
    case 'private_room':
      return 'Private room'
    case 'digging_kotatsu':
      return 'Digging kotatsu'
    case 'stand_bar':
      return 'Stand bar'
    case 'semi_private_room':
      return 'Semi private room'
    case 'terrace':
      return 'Terrace'
    case 'Separation':
      return 'Separation'
    case 'table':
    default:
      return 'Table'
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
  if (normalized.startsWith('menu-')) {
    const sourceKey = normalized.slice('menu-'.length).trim()
    if (sourceKey) return sourceKey
  }
  const parts = normalized.split('-')
  if (parts.length < 2) return null
  return parts[parts.length - 1] ?? null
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
      is_izakaya: doc.is_izakaya === true,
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
): Promise<
  Map<
    string,
    {
      id: number
      present_title: string | null
      slug: string
    }
  >
> {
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
      present_title: normalizeText(doc.present_title),
      slug: normalizeText(doc.slug),
    }))
    .filter(
      (doc): doc is { id: number; slug: string; present_title: string | null } =>
        doc.id != null && Boolean(doc.slug),
    )

  return new Map(docs.map((doc) => [doc.slug, doc]))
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
  const storeDirs = (await readdir(runDir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  if (storeDirs.length === 0) {
    throw new Error(`No store directories found under ${runDir}`)
  }

  // eslint-disable-next-line no-console
  console.log('[merge-ai-categorize] start', {
    aiCategorizationRoot: runDir,
    aiTranslationRoot: runDir,
    runDir,
    storeDirs: storeDirs.length,
    useBundledInputs: false,
  })

  const allUnits = await loadMergedStoreSeedUnits({
    paths: {
      aiCategorizationRoot: runDir,
      aiTranslationRoot: runDir,
    },
    storeDirNames: storeDirs,
    useBundledInputs: false,
  })

  if (allUnits.length === 0) {
    throw new Error(`No merged store units found under ${runDir}`)
  }

  const units = allUnits

  const storeCategoryMap = await loadCategoryMap(
    payload,
    'categories',
    units.flatMap((unit) => unit.store.categories),
  )
  const menuCategoryMap = await loadCategoryMap(
    payload,
    'categories',
    units.flatMap((unit) => unit.menus.flatMap((menu) => menu.categorySlugs)),
  )
  const locationCategoryMap = await loadCategoryMap(
    payload,
    'location-categories',
    units.flatMap((unit) => unit.store.locationCategories),
  )

  const existingStores = await loadExistingStores(payload, units)

  let storesUpdated = 0
  let menusUpdated = 0
  let menusCreated = 0
  let seatsUpdated = 0
  let skippedStores = 0
  let skippedMenus = 0
  let skippedSeats = 0
  const skippedMenuMatches: Array<{
    menuKey: string
    reason: string
    storeId: string | number
  }> = []
  const unresolvedCategoryMappings: Array<{
    menuKey: string
    missingSlugs: string[]
    storeId: string | number
  }> = []
  const mappingChecks: Array<{
    missingCategoryKeys: string[]
    missingMenuKeys: string[]
    storeId: string | number
  }> = []

  for (const unit of units) {
    const storeRunDir = path.join(runDir, unit.storeDirName)
    const menusAi = await readJsonFile<CategorizationMenusAiOutput | null>(
      path.join(storeRunDir, 'menus.ai.json'),
      null,
    )
    const menuCategoriesAi =
      await readJsonFile<CategorizationMenuCategoriesAiOutput | null>(
        path.join(storeRunDir, 'menu_categories.ai.json'),
        null,
      )
    const menuGroupsAi = await readJsonFile<CategorizationMenuGroupsAiOutput | null>(
      path.join(storeRunDir, 'menu_groups.ai.json'),
      null,
    )

    const tabelogStoreId = normalizeText(unit.store.tabelogStoreId)
    let storeDoc =
      (tabelogStoreId
        ? existingStores.byTabelogStoreId.get(tabelogStoreId)
        : null) ??
      existingStores.bySlug.get(unit.store.slug) ??
      null

    if (!storeDoc) {
      const createdStore = await payload.create({
        collection: 'stores',
        data: {
          address: unit.store.address,
          avg_price: unit.store.avgPrice,
          categories: resolveCategoryIds(unit.store.categories, storeCategoryMap),
          descript: unit.store.descript,
          google_place_id: unit.store.googlePlaceId,
          is_closed: unit.store.isClosed,
          is_izakaya: unit.aiMeta.storeContent?.is_izakaya === true,
          lat: unit.store.lat,
          lng: unit.store.lng,
          location_categories: resolveCategoryIds(
            unit.store.locationCategories,
            locationCategoryMap,
          ),
          name: unit.store.name,
          notice: unit.store.notice,
          opened_date: unit.store.openedDate,
          price_avg: unit.store.priceAvg,
          present_title: buildPresentTitle(unit.store.name, unit.store.slug),
          search_text: unit.store.searchText,
          search_token: unit.store.searchToken,
          slug: unit.store.slug,
          sns: unit.store.sns,
          sub_descript: unit.store.subDescript,
          summary: unit.store.summary,
          tabelog_store_id: tabelogStoreId ?? unit.store.tabelogStoreId,
          telephone: unit.store.telephone,
          tenant_id: 'system',
          rating: unit.store.totalRating ?? 0,
        } as any,
        draft: false,
        depth: 0,
        overrideAccess: true,
      })

      const createdStoreId = toNumberId(createdStore?.id)
      if (createdStoreId == null) {
        throw new Error(
          `Failed to create store for storeDirName=${unit.storeDirName}`,
        )
      }

      storeDoc = {
        categories: resolveCategoryIds(unit.store.categories, storeCategoryMap),
        id: createdStoreId,
        is_izakaya: unit.aiMeta.storeContent?.is_izakaya === true,
        location_categories: resolveCategoryIds(
          unit.store.locationCategories,
          locationCategoryMap,
        ),
        slug: unit.store.slug,
        tabelog_store_id: tabelogStoreId ?? unit.store.tabelogStoreId,
        tenant_id: 'system',
      }

      existingStores.bySlug.set(unit.store.slug, storeDoc)
      if (storeDoc.tabelog_store_id) {
        existingStores.byTabelogStoreId.set(
          storeDoc.tabelog_store_id,
          storeDoc,
        )
      }

      payload.logger.info({
        message: 'Created missing store during categorize merge',
        storeDirName: unit.storeDirName,
        store_id: createdStoreId,
      })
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
    const nextIsIzakaya = unit.aiMeta.storeContent?.is_izakaya === true
    const currentIsIzakaya = storeDoc.is_izakaya === true

    if (
      !areRelationshipIdArraysEqual(nextStoreCategoryIds, currentStoreCategoryIds) ||
      !areRelationshipIdArraysEqual(
        nextLocationCategoryIds,
        currentLocationCategoryIds,
      ) ||
      nextIsIzakaya !== currentIsIzakaya
    ) {
      await payload.update({
        collection: 'stores',
        id: storeDoc.id,
        data: {
          categories: nextStoreCategoryIds,
          is_izakaya: nextIsIzakaya,
          location_categories: nextLocationCategoryIds,
        } as any,
        depth: 0,
        overrideAccess: true,
      })

      storesUpdated += 1
    }

    const groupBySlug = await loadExistingMenuGroupsForStore(
      payload,
      Number(storeDoc.id),
    )
    const groupIdByKey = new Map<string, number>()
    for (const group of unit.menuGroups) {
      const persistedId = group.slug ? groupBySlug.get(group.slug)?.id ?? null : null
      if (persistedId != null) {
        groupIdByKey.set(group.key, persistedId)
      }
    }

    const menuGroupAiByKey = new Map(
      (menuGroupsAi?.menu_groups ?? []).map((group) => [group.key, group] as const),
    )

    for (const group of unit.menuGroups) {
      const aiGroup = menuGroupAiByKey.get(group.key) ?? null
      const localizedName = mergeLocalizedText(group.name, aiGroup?.name)
      const localizedDescription = mergeLocalizedText(
        group.description,
        aiGroup?.description,
      )
      const existingMenuGroup = group.slug ? groupBySlug.get(group.slug) ?? null : null
      const data = {
        description: localizedDescription,
        name: localizedName,
        order: aiGroup?.order ?? group.order ?? 0,
        present_title:
          normalizeText(existingMenuGroup?.present_title) ??
          buildPresentTitle(localizedName, group.slug ?? group.key),
        slug: group.slug ?? group.key,
        store: Number(storeDoc.id),
      }

      const existingMenuGroupId = group.slug
        ? groupBySlug.get(group.slug)?.id ?? null
        : null
      const persisted = (
        existingMenuGroupId
          ? await payload.update({
              collection: 'menu-groups',
              id: existingMenuGroupId,
              data: data as any,
              depth: 0,
              overrideAccess: true,
            })
          : await payload.create({
              collection: 'menu-groups',
              data: data as any,
              draft: false,
              depth: 0,
              overrideAccess: true,
            })
      ) as { id?: number | string }

      const persistedGroupId = toNumberId(persisted.id)
      if (persistedGroupId == null) {
        throw new Error(`Invalid menu-group id for ${group.key}`)
      }

      groupBySlug.set(data.slug, {
        id: persistedGroupId,
        present_title: data.present_title,
        slug: data.slug,
      })
      groupIdByKey.set(group.key, persistedGroupId)
      menusUpdated += 1
    }

    const existingMenus = await loadExistingMenusForStore(
      payload,
      Number(storeDoc.id),
    )
    const existingMenusBySourceKey = new Map<string, ExistingMenuDoc[]>()
    for (const existingMenu of existingMenus) {
      const sourceKey = extractMenuKeyFromSlug(existingMenu.slug)
      if (!sourceKey) continue
      existingMenusBySourceKey.set(sourceKey, [
        ...(existingMenusBySourceKey.get(sourceKey) ?? []),
        existingMenu,
      ])
    }
    const menuAiByKey = new Map(
      (menusAi?.menus ?? []).map((menu) => [menu.key, menu] as const),
    )
    const menuCategoryAiByKey = new Map(
      (menuCategoriesAi?.menu_categories ?? []).map((item) => [
        item.menu_key,
        item,
      ] as const),
    )
    const unitMenuKeys = unit.menus.map((menu) => menu.key)
    const missingCategoryKeys = unitMenuKeys.filter(
      (key) => !menuCategoryAiByKey.has(key),
    )
    const missingMenuKeys = (menuCategoriesAi?.menu_categories ?? [])
      .map((item) => item.menu_key)
      .filter((key) => !menuAiByKey.has(key))
    mappingChecks.push({
      missingCategoryKeys: missingCategoryKeys.slice(0, 20),
      missingMenuKeys: missingMenuKeys.slice(0, 20),
      storeId: storeDoc.id,
    })
    console.log('[merge-ai-categorize] menu category mapping check', {
      missingCategoryKeys: missingCategoryKeys.slice(0, 20),
      missingMenuKeys: missingMenuKeys.slice(0, 20),
      store: storeDoc.id,
      totalMenuCategories: (menuCategoriesAi?.menu_categories ?? []).length,
      totalMenuKeys: unitMenuKeys.length,
    })

    for (const menu of unit.menus) {
      const aiMenu = menuAiByKey.get(menu.key) ?? null
      const groupId = menu.groupKey
        ? groupIdByKey.get(menu.groupKey) ?? null
        : null
      const localizedTitle = mergeLocalizedText(menu.title, aiMenu?.title)
      const localizedDescription = mergeLocalizedText(
        menu.description,
        aiMenu?.description,
      )
      const nextCategoryIds = resolveCategoryIds(
        menu.categorySlugs,
        menuCategoryMap,
      )
      const missingCategorySlugs = menu.categorySlugs.filter(
        (slug) => !menuCategoryMap.has(slug),
      )
      if (missingCategorySlugs.length > 0) {
        unresolvedCategoryMappings.push({
          menuKey: menu.key,
          missingSlugs: missingCategorySlugs,
          storeId: storeDoc.id,
        })
      }
      const existingMenu = shiftExistingMenu(
        existingMenusBySourceKey,
        menu.key,
      )
      const data = {
        categories: nextCategoryIds,
        currency:
          normalizeText(aiMenu?.currency) ??
          normalizeText(menu.currency) ??
          'JPY',
        description: localizedDescription,
        group: groupId,
        is_signature: Boolean(aiMenu?.is_signature ?? menu.isSignature),
        order: aiMenu?.order ?? menu.order,
        present_title:
          normalizeText(existingMenu?.present_title) ??
          buildPresentTitle(localizedTitle, menu.key),
        price_amount:
          typeof aiMenu?.price_amount === 'number'
            ? aiMenu.price_amount
            : menu.priceAmount,
        price_note:
          normalizeText(aiMenu?.price_note) ?? normalizeText(menu.priceNote),
        price_text:
          normalizeText(aiMenu?.price_text) ?? normalizeText(menu.priceText),
        slug: normalizeText(existingMenu?.slug) ?? `menu-${menu.key}`,
        store: Number(storeDoc.id),
        title: localizedTitle,
        type: normalizeMenuType(aiMenu?.type ?? menu.type),
      }
      const persisted = existingMenu
        ? ((await payload.update({
            collection: 'menus',
            id: existingMenu.id,
            data: data as any,
            depth: 0,
            overrideAccess: true,
          })) as { id?: number | string })
        : ((await payload.create({
            collection: 'menus',
            data: data as any,
            draft: false,
            depth: 0,
            overrideAccess: true,
          })) as { id?: number | string })

      const persistedMenuId = toNumberId(persisted.id)
      if (persistedMenuId == null) {
        throw new Error(`Invalid menu id for ${menu.key}`)
      }

      if (existingMenu) {
        menusUpdated += 1
        existingMenusBySourceKey.set(menu.key, [
          {
            ...(existingMenu ?? {}),
            categories: data.categories,
            group: data.group,
            id: persistedMenuId,
            order: data.order,
            price_text: data.price_text,
            present_title: data.present_title,
            slug: data.slug,
            title: data.title,
            type: data.type,
          } as ExistingMenuDoc,
        ])
      } else {
        menusCreated += 1
        existingMenusBySourceKey.set(menu.key, [
          {
            categories: data.categories,
            group: data.group,
            id: persistedMenuId,
            order: data.order,
            price_text: data.price_text,
            present_title: data.present_title,
            slug: data.slug,
            title: data.title,
            type: data.type,
          } as ExistingMenuDoc,
        ])
      }
    }

    const existingSeats = await loadExistingSeatsForStore(payload, Number(storeDoc.id))
    const seatBuckets = new Map<string, ExistingSeatDoc[]>()
    for (const doc of existingSeats) {
      const key = buildSeatMatchKey(doc)
      seatBuckets.set(key, [...(seatBuckets.get(key) ?? []), doc])
    }

    for (const seat of unit.seats) {
      const normalizedSeatType = normalizeSeatType(seat.type)
      const existingSeat = shiftExistingSeat(seatBuckets, normalizedSeatType)
      const nextCategoryIds = resolveCategoryIds(
        seat.categorySlugs,
        storeCategoryMap,
      )
      const data = {
        categories: nextCategoryIds,
        present_title: getSeatPresentTitle(normalizedSeatType),
        store: Number(storeDoc.id),
        type: normalizedSeatType,
      }

      const persisted = existingSeat
        ? await payload.update({
            collection: 'seats',
            id: existingSeat.id,
            data: data as any,
            depth: 0,
            overrideAccess: true,
          })
        : await payload.create({
            collection: 'seats',
            data: data as any,
            draft: false,
            depth: 0,
            overrideAccess: true,
          })

      if (!(persisted as { id?: number | string })?.id) {
        throw new Error(`Invalid seat id for ${seat.key}`)
      }

      seatsUpdated += 1
    }
  }

  // eslint-disable-next-line no-console
  console.log('[merge-ai-categorize] done', {
    menusUpdated,
    menusCreated,
    runDir,
    mappingChecks: mappingChecks.filter(
      (check) =>
        check.missingCategoryKeys.length > 0 ||
        check.missingMenuKeys.length > 0,
    ),
    unresolvedCategoryMappings:
      unresolvedCategoryMappings.length > 0
        ? unresolvedCategoryMappings.slice(0, 50)
        : undefined,
    skippedMenuMatches:
      skippedMenuMatches.length > 0 ? skippedMenuMatches : undefined,
    seatsUpdated,
    skippedMenus,
    skippedSeats,
    skippedStores,
    storesUpdated,
    stores: units.length,
  })

  process.exit(0)
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('[merge-ai-categorize] failed', error)
  process.exit(1)
})
