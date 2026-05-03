import type { Dirent } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type {
  AiMenuCategoriesOutput,
  AiMenuGroupsOutput,
  AiMenusOutput,
  AiSeatCategoriesOutput,
  AiStoreCategoriesOutput,
  AiStoreContentOutput,
  DataizationMenu,
  DataizationMenuGroup,
  DataizationMenuImagesPayload,
  DataizationSeatsPayload,
  DataizationStorePayload,
  LocalizedTextSeed,
  MergedStoreSeedGroup,
  MergedStoreSeedMenu,
  MergedStoreSeedUnit,
  StoreRefSeed,
} from './types'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const DEFAULT_REPO_ROOT = path.resolve(dirname, '../../../../../../')
const DEFAULT_DATAIZATION_ROOT = path.join(DEFAULT_REPO_ROOT, 'crawler/outputs/dataization')
const DEFAULT_AI_ROOT = path.join(DEFAULT_REPO_ROOT, 'apps/ai/outputs')
const DEFAULT_TRANSLATION_ROOT = path.join(DEFAULT_AI_ROOT, 'translation')
const DEFAULT_CATEGORIZATION_ROOT = path.join(DEFAULT_AI_ROOT, 'categorization')

export type MergedStoreAdapterPaths = {
  aiCategorizationRoot: string
  aiTranslationRoot: string
  dataizationRoot: string
  repoRoot: string
}

export function getDefaultMergedStoreAdapterPaths(): MergedStoreAdapterPaths {
  return {
    aiCategorizationRoot: DEFAULT_CATEGORIZATION_ROOT,
    aiTranslationRoot: DEFAULT_TRANSLATION_ROOT,
    dataizationRoot: DEFAULT_DATAIZATION_ROOT,
    repoRoot: DEFAULT_REPO_ROOT,
  }
}

export function resolveMergedStoreAdapterPaths(
  paths: Partial<MergedStoreAdapterPaths> = {},
): MergedStoreAdapterPaths {
  const defaults = getDefaultMergedStoreAdapterPaths()

  return {
    aiCategorizationRoot: paths.aiCategorizationRoot ?? defaults.aiCategorizationRoot,
    aiTranslationRoot: paths.aiTranslationRoot ?? defaults.aiTranslationRoot,
    dataizationRoot: paths.dataizationRoot ?? defaults.dataizationRoot,
    repoRoot: paths.repoRoot ?? defaults.repoRoot,
  }
}

export async function listMergedStoreSeedSources(
  paths: Partial<MergedStoreAdapterPaths> = {},
): Promise<string[]> {
  const resolvedPaths = resolveMergedStoreAdapterPaths(paths)
  const entries = await readdir(resolvedPaths.dataizationRoot, { withFileTypes: true })

  return entries
    .filter((entry: Dirent) => entry.isDirectory())
    .map((entry: Dirent) => entry.name)
    .sort()
}

export async function loadMergedStoreSeedUnit(
  storeDirName: string,
  paths: Partial<MergedStoreAdapterPaths> = {},
): Promise<MergedStoreSeedUnit> {
  const resolvedPaths = resolveMergedStoreAdapterPaths(paths)
  const dataDir = path.join(resolvedPaths.dataizationRoot, storeDirName)
  const translationDir = path.join(resolvedPaths.aiTranslationRoot, storeDirName)
  const categorizationDir = path.join(resolvedPaths.aiCategorizationRoot, storeDirName)

  const [
    storePayload,
    menuGroupsPayload,
    menusPayload,
    seatsPayload,
    menuImagesPayload,
    aiStoreContent,
    aiMenus,
    aiMenuGroups,
    aiStoreCategories,
    aiMenuCategories,
    aiSeatCategories,
  ] = await Promise.all([
    readJsonFile<DataizationStorePayload>(path.join(dataDir, 'store.payload.json'), {}),
    readJsonFile<{ menu_groups: DataizationMenuGroup[]; store_ref?: StoreRefSeed }>(
      path.join(dataDir, 'menu_groups.payload.json'),
      { menu_groups: [], store_ref: {} },
    ),
    readJsonFile<{ menus: DataizationMenu[]; store_ref?: StoreRefSeed }>(
      path.join(dataDir, 'menus.payload.json'),
      { menus: [], store_ref: {} },
    ),
    readJsonFile<DataizationSeatsPayload>(path.join(dataDir, 'seats.payload.json'), {
      seats: [],
      store_ref: {},
    }),
    readJsonFile<DataizationMenuImagesPayload>(path.join(dataDir, 'menu_images.payload.json'), {
      menu_images: [],
      store_ref: {},
    }),
    readJsonFile<AiStoreContentOutput | null>(path.join(translationDir, 'store_content.ai.json'), null),
    readJsonFile<AiMenusOutput | null>(path.join(translationDir, 'menus.ai.json'), null),
    readJsonFile<AiMenuGroupsOutput | null>(path.join(translationDir, 'menu_groups.ai.json'), null),
    readJsonFile<AiStoreCategoriesOutput | null>(
      path.join(categorizationDir, 'store_categories.ai.json'),
      null,
    ),
    readJsonFile<AiMenuCategoriesOutput | null>(path.join(categorizationDir, 'menu_categories.ai.json'), null),
    readJsonFile<AiSeatCategoriesOutput | null>(path.join(categorizationDir, 'seat_categories.json'), null),
  ])

  const storeRef =
    menuGroupsPayload.store_ref ??
    menusPayload.store_ref ??
    seatsPayload.store_ref ??
    menuImagesPayload.store_ref ??
    aiStoreContent?.store_ref ??
    aiMenus?.store_ref ??
    aiMenuGroups?.store_ref ??
    aiStoreCategories?.store_ref ??
    aiMenuCategories?.store_ref ??
    aiSeatCategories?.store_ref ??
    {}

  const aiMenuByKey = new Map((aiMenus?.menus ?? []).map((menu) => [menu.key, menu]))
  const aiMenuGroupByKey = new Map((aiMenuGroups?.menu_groups ?? []).map((group) => [group.key, group]))
  const menuCategorySlugsByKey = new Map(
    (aiMenuCategories?.menu_categories ?? []).map((item) => [item.menu_key, normalizeSlugList(item.categories)]),
  )
  const seatCategorySlugsByKey = new Map(
    (aiSeatCategories?.seat_categories ?? []).map((item) => [item.seat_key, normalizeSlugList(item.categories)]),
  )
  const menuImagesByMenuKey = new Map<string, DataizationMenuImagesPayload['menu_images']>()

  for (const image of menuImagesPayload.menu_images ?? []) {
    menuImagesByMenuKey.set(image.menu_key, [...(menuImagesByMenuKey.get(image.menu_key) ?? []), image])
  }

  const menuGroups: MergedStoreSeedGroup[] = (menuGroupsPayload.menu_groups ?? []).map((group) => {
    const aiGroup = aiMenuGroupByKey.get(group.key)
    return {
      description: mergeLocalizedText(group.description, aiGroup?.description),
      key: group.key,
      name: mergeLocalizedText(group.name, aiGroup?.name),
      order: group.order ?? 0,
      slug: normalizeText(group.slug) ?? group.key,
    }
  })

  const menus: MergedStoreSeedMenu[] = (menusPayload.menus ?? []).map((menu) => {
    const aiMenu = aiMenuByKey.get(menu.key)
    return {
      categorySlugs: menuCategorySlugsByKey.get(menu.key) ?? [],
      currency: normalizeText(aiMenu?.currency) ?? normalizeText(menu.currency) ?? 'JPY',
      description: mergeLocalizedText(menu.description, aiMenu?.description),
      groupKey: normalizeText(aiMenu?.group_key) ?? normalizeText(menu.group_key),
      isSignature: Boolean(aiMenu?.is_signature ?? menu.is_signature),
      key: menu.key,
      order: aiMenu?.order ?? menu.order,
      priceAmount: aiMenu?.price_amount ?? menu.price_amount ?? null,
      priceNote: normalizeText(aiMenu?.price_note) ?? normalizeText(menu.price_note),
      priceText: normalizeText(aiMenu?.price_text) ?? normalizeText(menu.price_text),
      thumbnailUrl: normalizeText(aiMenu?.thumbnail_url) ?? normalizeText(menu.thumbnail_url),
      title: mergeLocalizedText(menu.title, aiMenu?.title),
      type: aiMenu?.type ?? menu.type,
    }
  })

  return {
    aiMeta: {
      menuContent: aiMenus?.meta ?? aiMenuGroups?.meta ?? null,
      storeContent: aiStoreContent?.meta ?? null,
    },
    menuGroups,
    menuImagesByMenuKey,
    menus,
    seatCategorySlugsByKey,
    store: {
      address: {
        en: normalizeText(aiStoreContent?.address?.en) ?? normalizeText(storePayload.address?.en) ?? '',
        ja: aiStoreContent?.address?.ja ?? storePayload.address?.ja ?? {},
        ko: normalizeText(aiStoreContent?.address?.ko) ?? normalizeText(storePayload.address?.ko) ?? '',
      },
      avgPrice: storePayload.avg_price ?? null,
      categories: normalizeSlugList(aiStoreCategories?.categories),
      descript: mergeLocalizedText(storePayload.descript, aiStoreContent?.descript),
      googlePlaceId: normalizeText(storePayload.google_place_id),
      lat: normalizeText(storePayload.lat) ?? '',
      lng: normalizeText(storePayload.lng) ?? '',
      name: mergeLocalizedText(storePayload.name, aiStoreContent?.name),
      openedDate: normalizeText(storePayload.opened_date),
      priceAvg: normalizeText(storePayload.price_avg),
      searchText: ensureLocalizedText(storePayload.search_text),
      searchToken: {
        en: normalizeStringArray(storePayload.search_token?.en),
        ja: normalizeStringArray(storePayload.search_token?.ja),
        ko: normalizeStringArray(storePayload.search_token?.ko),
      },
      slug: normalizeText(storePayload.slug) ?? buildStoreSlug(storeRef, storeDirName),
      sns: {
        instagram: normalizeText(storePayload.sns?.instagram) ?? '',
      },
      subDescript: ensureLocalizedText(storePayload.sub_descript),
      summary: mergeLocalizedText(storePayload.summary, aiStoreContent?.summary),
      tabelogStoreId: normalizeText(storePayload.tabelog_store_id) ?? normalizeText(storeRef.tabelog_store_id),
      telephone: normalizeText(storePayload.telephone),
      thumbnailUrl: normalizeText(storePayload.thumbnail_url),
      totalRating: storePayload.total_rating ?? null,
    },
    storeDirName,
    storeRef,
  }
}

export async function loadMergedStoreSeedUnits(input: {
  limit?: number
  paths?: Partial<MergedStoreAdapterPaths>
  storeDirNames?: string[]
} = {}): Promise<MergedStoreSeedUnit[]> {
  const storeDirNames = input.storeDirNames ?? (await listMergedStoreSeedSources(input.paths))
  const limitedStoreDirNames =
    typeof input.limit === 'number' ? storeDirNames.slice(0, input.limit) : storeDirNames

  return Promise.all(
    limitedStoreDirNames.map((storeDirName) => loadMergedStoreSeedUnit(storeDirName, input.paths)),
  )
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await readFile(filePath, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function normalizeText(value: unknown) {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text.length > 0 ? text : null
}

function ensureLocalizedText(value?: LocalizedTextSeed | null): LocalizedTextSeed {
  return {
    en: normalizeText(value?.en) ?? '',
    ja: normalizeText(value?.ja) ?? '',
    ko: normalizeText(value?.ko) ?? '',
  }
}

function mergeLocalizedText(
  base?: LocalizedTextSeed | null,
  overlay?: LocalizedTextSeed | null,
): LocalizedTextSeed {
  const baseText = ensureLocalizedText(base)
  return {
    en: normalizeText(overlay?.en) ?? baseText.en ?? '',
    ja: normalizeText(overlay?.ja) ?? baseText.ja ?? '',
    ko: normalizeText(overlay?.ko) ?? baseText.ko ?? '',
  }
}

function normalizeSlugList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const items: string[] = []

  for (const item of value) {
    const slug = normalizeText(item)
    if (!slug || seen.has(slug)) continue
    seen.add(slug)
    items.push(slug)
  }

  return items
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => normalizeText(item))
    .filter((item): item is string => Boolean(item))
}

function buildStoreSlug(storeRef: StoreRefSeed, storeDirName: string) {
  return normalizeText(storeRef.tabelog_store_id)
    ? `tabelog-${storeRef.tabelog_store_id}`
    : storeDirName
}
