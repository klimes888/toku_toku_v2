import type { Dirent } from 'node:fs'
import { access, readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type {
  AiMenuCategoriesOutput,
  AiMenuGroupsOutput,
  AiMenusOutput,
  AiSeatCategoriesOutput,
  AiStoreCategoriesOutput,
  AiStoreLocationCategoriesOutput,
  AiStoreContentOutput,
  DataizationMenu,
  DataizationMenuGroup,
  DataizationMenuImagesPayload,
  DataizationPaymentsPayload,
  DataizationRatingsPayload,
  DataizationSeatsPayload,
  DataizationStoreOpeningHoursPayload,
  DataizationStorePriceRangePayload,
  DataizationStorePayload,
  GoogleExtractOutput,
  ImportAssetCategory,
  ImportAssetRef,
  LocalizedTextSeed,
  MergedStoreSeedGroup,
  MergedStoreSeedMenu,
  MergedStoreSeedSeat,
  MergedStoreSeedUnit,
  StoreRefSeed,
} from './types'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const DEFAULT_REPO_ROOT = path.resolve(dirname, '../../../../../../')
const DEFAULT_DATAIZATION_ROOT = path.join(
  DEFAULT_REPO_ROOT,
  'crawler/outputs/dataization',
)
const DEFAULT_EXTRACT_ROOT = path.join(
  DEFAULT_REPO_ROOT,
  'crawler/outputs/extract',
)
const DEFAULT_AI_ROOT = path.join(DEFAULT_REPO_ROOT, 'apps/ai/outputs')
const DEFAULT_TRANSLATION_ROOT = path.join(DEFAULT_AI_ROOT, 'store_contents')
const DEFAULT_CATEGORIZATION_ROOT = path.join(DEFAULT_AI_ROOT, 'categorization')
const DEFAULT_GOOGLE_EXTRACT_ROOT = path.join(
  DEFAULT_REPO_ROOT,
  'crawler/outputs/google_extract',
)
const DEFAULT_GOOGLE_IMAGES_ROOT = path.join(
  DEFAULT_REPO_ROOT,
  'crawler/outputs/google_images',
)
const DEFAULT_SERVER_INPUTS_ROOT = path.join(
  DEFAULT_REPO_ROOT,
  'apps/server/src/inputs',
)

export type MergedStoreAdapterPaths = {
  aiCategorizationRoot: string
  aiTranslationRoot: string
  cleanupImagesRoot: string
  dataizationRoot: string
  extractRoot: string
  googleExtractRoot: string
  googleImagesRoot: string
  inputsRoot: string
  repoRoot: string
}

export function getDefaultMergedStoreAdapterPaths(): MergedStoreAdapterPaths {
  return {
    aiCategorizationRoot: DEFAULT_CATEGORIZATION_ROOT,
    aiTranslationRoot: DEFAULT_TRANSLATION_ROOT,
    cleanupImagesRoot: path.join(
      DEFAULT_REPO_ROOT,
      'crawler/outputs/cleanup-images',
    ),
    dataizationRoot: DEFAULT_DATAIZATION_ROOT,
    extractRoot: DEFAULT_EXTRACT_ROOT,
    googleExtractRoot: DEFAULT_GOOGLE_EXTRACT_ROOT,
    googleImagesRoot: DEFAULT_GOOGLE_IMAGES_ROOT,
    inputsRoot: DEFAULT_SERVER_INPUTS_ROOT,
    repoRoot: DEFAULT_REPO_ROOT,
  }
}

export function resolveMergedStoreAdapterPaths(
  paths: Partial<MergedStoreAdapterPaths> = {},
): MergedStoreAdapterPaths {
  const defaults = getDefaultMergedStoreAdapterPaths()

  return {
    aiCategorizationRoot:
      paths.aiCategorizationRoot ?? defaults.aiCategorizationRoot,
    aiTranslationRoot: paths.aiTranslationRoot ?? defaults.aiTranslationRoot,
    cleanupImagesRoot: paths.cleanupImagesRoot ?? defaults.cleanupImagesRoot,
    dataizationRoot: paths.dataizationRoot ?? defaults.dataizationRoot,
    extractRoot: paths.extractRoot ?? defaults.extractRoot,
    googleExtractRoot: paths.googleExtractRoot ?? defaults.googleExtractRoot,
    googleImagesRoot: paths.googleImagesRoot ?? defaults.googleImagesRoot,
    inputsRoot: paths.inputsRoot ?? defaults.inputsRoot,
    repoRoot: paths.repoRoot ?? defaults.repoRoot,
  }
}

export function isEligibleIzakayaStoreUnit(unit: {
  aiMeta?: {
    storeContent?: AiStoreContentOutput | null
  }
}): boolean {
  return unit.aiMeta?.storeContent?.is_izakaya !== false
}

const googleExtractIndexCache = new Map<
  string,
  Promise<Map<string, GoogleExtractOutput>>
>()
const googleImagesIndexCache = new Map<string, Promise<Map<string, string>>>()

export async function listMergedStoreSeedSources(
  paths: Partial<MergedStoreAdapterPaths> = {},
): Promise<string[]> {
  const resolvedPaths = await resolveBundledMergedStoreAdapterPaths(
    resolveMergedStoreAdapterPaths(paths),
  )
  const dataizationRoot = await resolveLatestRunRoot(
    resolvedPaths.dataizationRoot,
  )
  const entries = await readdir(dataizationRoot, { withFileTypes: true })

  return entries
    .filter((entry: Dirent) => entry.isDirectory())
    .map((entry: Dirent) => entry.name)
    .sort()
}

export async function loadMergedStoreSeedUnit(
  storeDirName: string,
  paths: Partial<MergedStoreAdapterPaths> = {},
  options: { useBundledInputs?: boolean } = {},
): Promise<MergedStoreSeedUnit> {
  const resolvedPaths = await resolveBundledMergedStoreAdapterPaths(
    resolveMergedStoreAdapterPaths(paths),
    options,
  )
  const [
    dataizationRoot,
    extractRoot,
    translationRoot,
    categorizationRoot,
    cleanupImagesRoot,
    googleImagesRoot,
  ] =
    await Promise.all([
      resolveLatestRunRoot(resolvedPaths.dataizationRoot),
      resolveLatestRunRoot(resolvedPaths.extractRoot),
      resolveLatestRunRoot(resolvedPaths.aiTranslationRoot),
      resolveLatestRunRoot(resolvedPaths.aiCategorizationRoot),
      resolveLatestRunRoot(resolvedPaths.cleanupImagesRoot),
      resolveLatestRunRoot(resolvedPaths.googleImagesRoot),
    ])
  const dataDir = path.join(dataizationRoot, storeDirName)
  const extractDir = path.join(extractRoot, storeDirName)
  const translationDir = path.join(
    translationRoot,
    storeDirName,
  )
  const categorizationDir = path.join(
    categorizationRoot,
    storeDirName,
  )
  const cleanupImagesDir = await resolveCleanupImagesDir(
    storeDirName,
    cleanupImagesRoot,
  )
  const [
    storePayload,
    extractStorePayload,
    menuGroupsPayload,
    menusPayload,
    seatsPayload,
    menuImagesPayload,
    paymentsPayload,
    storeOpeningHoursPayload,
    storePriceRangePayload,
    ratingsPayload,
    aiStoreContent,
    aiMenus,
    aiMenuGroups,
    aiStoreCategories,
    aiStoreLocationCategories,
    aiMenuCategories,
    aiMenuCategoriesFromTranslation,
    aiSeatCategories,
    cleanupAssets,
    googleExtractIndex,
    googleImagesIndex,
  ] = await Promise.all([
    readJsonFile<DataizationStorePayload>(
      path.join(dataDir, 'store.payload.json'),
      {},
    ),
    readJsonFile<{ store?: { genres?: string[] | null } | null }>(
      path.join(extractDir, 'store.json'),
      {},
    ),
    readJsonFile<{
      menu_groups: DataizationMenuGroup[]
      store_ref?: StoreRefSeed
    }>(path.join(dataDir, 'menu_groups.payload.json'), {
      menu_groups: [],
      store_ref: {},
    }),
    readJsonFile<{ menus: DataizationMenu[]; store_ref?: StoreRefSeed }>(
      path.join(dataDir, 'menus.payload.json'),
      { menus: [], store_ref: {} },
    ),
    readJsonFile<DataizationSeatsPayload>(
      path.join(dataDir, 'seats.payload.json'),
      {
        seats: [],
        store_ref: {},
      },
    ),
    readJsonFile<DataizationMenuImagesPayload>(
      path.join(dataDir, 'menu_images.payload.json'),
      {
        menu_images: [],
        store_ref: {},
      },
    ),
    readJsonFile<DataizationPaymentsPayload>(
      path.join(dataDir, 'payments.payload.json'),
      {
        payments: [],
        store_ref: {},
      },
    ),
    readJsonFile<DataizationStoreOpeningHoursPayload>(
      path.join(dataDir, 'store_opening_hours.payload.json'),
      {
        store_opening_hours: [],
        store_ref: {},
      },
    ),
    readJsonFile<DataizationStorePriceRangePayload>(
      path.join(dataDir, 'store_price_range.payload.json'),
      {
        store_price_range: [],
        store_ref: {},
      },
    ),
    readJsonFile<DataizationRatingsPayload>(
      path.join(dataDir, 'ratings.payload.json'),
      {
        ratings: [],
        store_ref: {},
      },
    ),
    readJsonFile<AiStoreContentOutput | null>(
      path.join(translationDir, 'store_content.ai.json'),
      null,
    ),
    readJsonFile<AiMenusOutput | null>(
      path.join(translationDir, 'menus.ai.json'),
      null,
    ),
    readJsonFile<AiMenuGroupsOutput | null>(
      path.join(translationDir, 'menu_groups.ai.json'),
      null,
    ),
    readJsonFile<AiStoreCategoriesOutput | null>(
      path.join(categorizationDir, 'store_categories.ai.json'),
      null,
    ),
    readJsonFile<AiStoreLocationCategoriesOutput | null>(
      path.join(categorizationDir, 'store_location_categories.ai.json'),
      null,
    ),
    readJsonFile<AiMenuCategoriesOutput | null>(
      path.join(categorizationDir, 'menu_categories.ai.json'),
      null,
    ),
    readJsonFile<AiMenuCategoriesOutput | null>(
      path.join(translationDir, 'menu_categories.ai.json'),
      null,
    ),
    readJsonFile<AiSeatCategoriesOutput | null>(
      path.join(categorizationDir, 'seat_categories.json'),
      null,
    ),
    collectCleanupAssets(cleanupImagesDir),
    loadLatestGoogleExtractIndex(resolvedPaths.googleExtractRoot),
    loadLatestGoogleImagesIndex(googleImagesRoot),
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
    aiStoreLocationCategories?.store_ref ??
    aiMenuCategories?.store_ref ??
    aiMenuCategoriesFromTranslation?.store_ref ??
    aiSeatCategories?.store_ref ??
    {}

  const aiMenuByKey = new Map(
    (aiMenus?.menus ?? []).map((menu) => [menu.key, menu]),
  )
  const aiMenuGroupByKey = new Map(
    (aiMenuGroups?.menu_groups ?? []).map((group) => [group.key, group]),
  )
  const menuCategorySlugsByKey = new Map(
    (aiMenuCategories?.menu_categories ?? []).map((item) => [
      item.menu_key,
      normalizeSlugList(item.categories),
    ]),
  )
  const menuCategorySlugsByKeyFromTranslation = new Map(
    (aiMenuCategoriesFromTranslation?.menu_categories ?? []).map((item) => [
      item.menu_key,
      normalizeSlugList(item.categories),
    ]),
  )
  const seatCategorySlugsByKey = new Map(
    (aiSeatCategories?.seat_categories ?? []).map((item) => [
      item.seat_key,
      normalizeSlugList(item.categories),
    ]),
  )
  const menuImagesByMenuKey = new Map<
    string,
    DataizationMenuImagesPayload['menu_images']
  >()
  const seatAssetsByStem = new Map(
    cleanupAssets.byCategory.seat.map((asset) => [asset.fileStem, asset]),
  )

  for (const image of menuImagesPayload.menu_images ?? []) {
    menuImagesByMenuKey.set(image.menu_key, [
      ...(menuImagesByMenuKey.get(image.menu_key) ?? []),
      image,
    ])
  }

  const menuGroups: MergedStoreSeedGroup[] = (
    menuGroupsPayload.menu_groups ?? []
  ).map((group) => {
    const aiGroup = aiMenuGroupByKey.get(group.key)
    return {
      description: mergeLocalizedText(group.description, aiGroup?.description),
      key: group.key,
      name: mergeLocalizedText(group.name, aiGroup?.name),
      order: group.order ?? 0,
      slug: normalizeText(group.slug) ?? group.key,
    }
  })

  const menus: MergedStoreSeedMenu[] = (menusPayload.menus ?? []).map(
    (menu) => {
      const aiMenu = aiMenuByKey.get(menu.key)
      return {
        categorySlugs:
          menuCategorySlugsByKey.get(menu.key) ??
          menuCategorySlugsByKeyFromTranslation.get(menu.key) ??
          [],
        currency:
          normalizeText(aiMenu?.currency) ??
          normalizeText(menu.currency) ??
          'JPY',
        description: mergeLocalizedText(menu.description, aiMenu?.description),
        groupKey:
          normalizeText(aiMenu?.group_key) ?? normalizeText(menu.group_key),
        isSignature: Boolean(aiMenu?.is_signature ?? menu.is_signature),
        key: menu.key,
        order: aiMenu?.order ?? menu.order,
        priceAmount: aiMenu?.price_amount ?? menu.price_amount ?? null,
        priceNote:
          normalizeText(aiMenu?.price_note) ?? normalizeText(menu.price_note),
        priceText:
          normalizeText(aiMenu?.price_text) ?? normalizeText(menu.price_text),
        thumbnailUrl:
          normalizeText(aiMenu?.thumbnail_url) ??
          normalizeText(menu.thumbnail_url),
        title: mergeLocalizedText(menu.title, aiMenu?.title),
        type: aiMenu?.type ?? menu.type,
      }
    },
  )

  const seats: MergedStoreSeedSeat[] = (seatsPayload.seats ?? []).map(
    (seat) => {
      const thumbnailUrl = normalizeText(seat.thumbnail_url)
      const imageStem = normalizeImageStem(thumbnailUrl)

      return {
        categorySlugs: seatCategorySlugsByKey.get(seat.key) ?? [],
        image: imageStem ? (seatAssetsByStem.get(imageStem) ?? null) : null,
        key: seat.key,
        thumbnailUrl,
        type: normalizeText(seat.type),
      }
    },
  )

  const googleExtract =
    (normalizeText(storePayload.tabelog_store_id)
      ? googleExtractIndex.get(
          normalizeText(storePayload.tabelog_store_id) as string,
        )
      : null) ??
    (normalizeText(storeRef.tabelog_store_id)
      ? googleExtractIndex.get(
          normalizeText(storeRef.tabelog_store_id) as string,
        )
      : null) ??
    null

  const googleImagesDir =
    (normalizeText(storePayload.tabelog_store_id)
      ? googleImagesIndex.get(
          normalizeText(storePayload.tabelog_store_id) as string,
        )
      : null) ??
    (normalizeText(storeRef.tabelog_store_id)
      ? googleImagesIndex.get(
          normalizeText(storeRef.tabelog_store_id) as string,
        )
      : null) ??
    path.join(googleImagesRoot, storeDirName)

  const googleMainImages = await collectGoogleMainImages(googleImagesDir)

  return {
    aiMeta: {
      menuContent: aiMenus?.meta ?? aiMenuGroups?.meta ?? null,
      storeContent: aiStoreContent ?? null,
    },
    mainImages: [...googleMainImages, ...cleanupAssets.byCategory.main],
    menuGroups,
    menuImagesByMenuKey,
    menus,
    payments: (paymentsPayload.payments ?? []).map((payment) => ({
      descript: normalizeText(payment.descript),
      type: normalizeText(payment.type),
      value: normalizeText(payment.value),
    })),
    popularTimes: toMergedPopularTimes(googleExtract),
    ratings: (ratingsPayload.ratings ?? []).map((rating) => ({
      ratings: typeof rating.ratings === 'number' ? rating.ratings : null,
      section: normalizeText(rating.section),
      type: normalizeText(rating.type),
    })),
    seatCategorySlugsByKey,
    seats,
    storeOpeningHours: (storeOpeningHoursPayload.store_opening_hours ?? []).map(
      (item) => ({
        closed: Boolean(item.closed),
        closeTime: normalizeText(item.close_time),
        dayOfWeek: normalizeDayOfWeek(item.day_of_week),
        lastOrder: {
          drink: normalizeText(item.last_order?.drink),
          food: normalizeText(item.last_order?.food),
        },
        openTime: normalizeText(item.open_time),
      }),
    ),
    storePriceRange: (storePriceRangePayload.store_price_range ?? []).map(
      (item) => ({
        maxPrice: typeof item.max_price === 'number' ? item.max_price : null,
        minPrice: typeof item.min_price === 'number' ? item.min_price : null,
        order: typeof item.order === 'number' ? item.order : null,
        priceLevel:
          typeof item.price_level === 'number' ? item.price_level : null,
        vote: typeof item.vote === 'number' ? item.vote : null,
      }),
    ),
    storeSpecialHours: [],
    store: {
      address: {
        en:
          normalizeAddress(aiStoreContent?.address?.en) ??
          normalizeAddress(storePayload.address?.en) ??
          {},
        ja:
          normalizeAddress(aiStoreContent?.address?.ja) ??
          normalizeAddress(storePayload.address?.ja) ??
          {},
        ko:
          normalizeAddress(aiStoreContent?.address?.ko) ??
          normalizeAddress(storePayload.address?.ko) ??
          {},
      },
      avgPrice: storePayload.avg_price ?? null,
      categories: normalizeSlugList(aiStoreCategories?.categories),
      locationCategories: normalizeSlugList(
        aiStoreLocationCategories?.categories,
      ),
      descript: mergeLocalizedText(
        storePayload.descript,
        aiStoreContent?.descript,
      ),
      genres: normalizeStringArray(
        storePayload.genres ?? extractStorePayload.store?.genres,
      ),
      googlePlaceId: normalizeText(storePayload.google_place_id),
      googlePlaceUrl: normalizeText(googleExtract?.url),
      googleRating:
        typeof googleExtract?.place_rating === 'number'
          ? googleExtract.place_rating
          : null,
      googleReviewTotalCount:
        typeof googleExtract?.place_review_total_count === 'number'
          ? googleExtract.place_review_total_count
          : null,
      isClosed:
        typeof googleExtract?.is_closed === 'boolean'
          ? googleExtract.is_closed
          : null,
      lat: normalizeText(storePayload.lat) ?? '',
      lng: normalizeText(storePayload.lng) ?? '',
      name: mergeLocalizedText(storePayload.name, aiStoreContent?.name),
      openedDate: normalizeText(storePayload.opened_date),
      priceAvg: normalizeText(storePayload.price_avg),
      notice: mergeLocalizedText(
        (storePayload as { notice?: LocalizedTextSeed | null }).notice,
        aiStoreContent?.notice,
      ),
      searchText: ensureLocalizedText(storePayload.search_text),
      searchToken: {
        en: normalizeStringArray(storePayload.search_token?.en),
        ja: normalizeStringArray(storePayload.search_token?.ja),
        ko: normalizeStringArray(storePayload.search_token?.ko),
      },
      slug: resolveStoreSlug(storePayload, storeRef, storeDirName),
      sns: {
        instagram: normalizeText(storePayload.sns?.instagram) ?? '',
      },
      subDescript: ensureLocalizedText(storePayload.sub_descript),
      summary: mergeLocalizedText(
        storePayload.summary,
        aiStoreContent?.summary,
      ),
      tabelogStoreId:
        normalizeText(storePayload.tabelog_store_id) ??
        normalizeText(storeRef.tabelog_store_id),
      tabelogReviewCount:
        typeof storePayload.tabelog_review_count === 'number'
          ? storePayload.tabelog_review_count
          : null,
      tabelogUrl: normalizeText(storePayload.tabelog_url),
      telephone: normalizeText(storePayload.telephone),
      thumbnailUrl: normalizeText(storePayload.thumbnail_url),
      totalRating: storePayload.total_rating ?? null,
    },
    storeDirName,
    storeRef,
  }
}

async function loadLatestGoogleExtractIndex(
  googleExtractRoot: string,
): Promise<Map<string, GoogleExtractOutput>> {
  const cacheKey = googleExtractRoot
  if (!googleExtractIndexCache.has(cacheKey)) {
    googleExtractIndexCache.set(
      cacheKey,
      buildLatestGoogleExtractIndex(googleExtractRoot),
    )
  }

  return googleExtractIndexCache.get(cacheKey) as Promise<
    Map<string, GoogleExtractOutput>
  >
}

async function buildLatestGoogleExtractIndex(
  googleExtractRoot: string,
): Promise<Map<string, GoogleExtractOutput>> {
  const latestDir = await resolveLatestDatedDirectory(googleExtractRoot)
  const rootDir = latestDir ?? googleExtractRoot
  if (!(await pathExists(rootDir))) {
    return new Map()
  }

  const entries = await readdir(rootDir, { withFileTypes: true })
  const files = entries.filter(
    (entry: Dirent) => entry.isFile() && entry.name.endsWith('.json'),
  )

  const index = new Map<string, GoogleExtractOutput>()

  await Promise.all(
    files.map(async (entry: Dirent) => {
      const filePath = path.join(rootDir, entry.name)
      const payload = await readJsonFile<GoogleExtractOutput | null>(
        filePath,
        null,
      )
      const tabelogStoreId =
        normalizeText(payload?.tabelog_store_id) ??
        normalizeText(payload?.store_ref?.tabelog_store_id)
      if (!payload || !tabelogStoreId) {
        return
      }

      index.set(tabelogStoreId, payload)
    }),
  )

  return index
}

async function loadLatestGoogleImagesIndex(
  googleImagesRoot: string,
): Promise<Map<string, string>> {
  const cacheKey = googleImagesRoot
  if (!googleImagesIndexCache.has(cacheKey)) {
    googleImagesIndexCache.set(
      cacheKey,
      buildLatestGoogleImagesIndex(googleImagesRoot),
    )
  }

  return googleImagesIndexCache.get(cacheKey) as Promise<Map<string, string>>
}

async function buildLatestGoogleImagesIndex(
  googleImagesRoot: string,
): Promise<Map<string, string>> {
  const latestDir = await resolveLatestDatedDirectory(googleImagesRoot)
  const rootDir = latestDir ?? googleImagesRoot
  if (!(await pathExists(rootDir))) {
    return new Map()
  }

  const entries = await readdir(rootDir, { withFileTypes: true })
  const dirs = entries.filter((entry: Dirent) => entry.isDirectory())
  const index = new Map<string, string>()

  await Promise.all(
    dirs.map(async (entry: Dirent) => {
      const dirPath = path.join(rootDir, entry.name)
      const meta = await readJsonFile<{
        tabelog_store_id?: string | null
        store_ref?: StoreRefSeed | null
      } | null>(path.join(dirPath, 'meta.json'), null)

      const tabelogStoreId =
        normalizeText(meta?.tabelog_store_id) ??
        normalizeText(meta?.store_ref?.tabelog_store_id)
      if (!tabelogStoreId) {
        return
      }

      index.set(tabelogStoreId, dirPath)
    }),
  )

  return index
}

async function resolveLatestDatedDirectory(
  rootDir: string,
): Promise<string | null> {
  if (!(await pathExists(rootDir))) {
    return null
  }

  const entries = await readdir(rootDir, { withFileTypes: true })
  const datedDirs = entries
    .filter(
      (entry: Dirent) =>
        entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name),
    )
    .map((entry: Dirent) => entry.name)
    .sort()

  if (datedDirs.length === 0) {
    return null
  }

  const latestDir = datedDirs[datedDirs.length - 1]
  return latestDir ? path.join(rootDir, latestDir) : null
}

async function resolveLatestRunRoot(rootDir: string): Promise<string> {
  const latestDir = await resolveLatestDatedDirectory(rootDir)
  return latestDir ?? rootDir
}

async function resolveBundledMergedStoreAdapterPaths(
  paths: MergedStoreAdapterPaths,
  options: { useBundledInputs?: boolean } = {},
): Promise<MergedStoreAdapterPaths> {
  if (options.useBundledInputs === false) {
    return paths
  }

  const latestBundleDir = await resolveLatestDatedDirectory(paths.inputsRoot)
  if (!latestBundleDir) {
    return paths
  }

  const bundledPaths = {
    aiCategorizationRoot: path.join(latestBundleDir, 'ai-categorization'),
    aiTranslationRoot: path.join(latestBundleDir, 'ai-translation'),
    cleanupImagesRoot: path.join(latestBundleDir, 'cleanup-images'),
    dataizationRoot: path.join(latestBundleDir, 'dataization'),
    extractRoot: path.join(latestBundleDir, 'extract'),
    googleExtractRoot: path.join(latestBundleDir, 'google-extract'),
    googleImagesRoot: path.join(latestBundleDir, 'google-images'),
  }

  return {
    ...paths,
    aiCategorizationRoot: (await pathExists(bundledPaths.aiCategorizationRoot))
      ? bundledPaths.aiCategorizationRoot
      : paths.aiCategorizationRoot,
    aiTranslationRoot: (await pathExists(bundledPaths.aiTranslationRoot))
      ? bundledPaths.aiTranslationRoot
      : paths.aiTranslationRoot,
    cleanupImagesRoot: (await pathExists(bundledPaths.cleanupImagesRoot))
      ? bundledPaths.cleanupImagesRoot
      : paths.cleanupImagesRoot,
    dataizationRoot: (await pathExists(bundledPaths.dataizationRoot))
      ? bundledPaths.dataizationRoot
      : paths.dataizationRoot,
    extractRoot: (await pathExists(bundledPaths.extractRoot))
      ? bundledPaths.extractRoot
      : paths.extractRoot,
    googleExtractRoot: (await pathExists(bundledPaths.googleExtractRoot))
      ? bundledPaths.googleExtractRoot
      : paths.googleExtractRoot,
    googleImagesRoot: (await pathExists(bundledPaths.googleImagesRoot))
      ? bundledPaths.googleImagesRoot
      : paths.googleImagesRoot,
  }
}

function toMergedPopularTimes(
  googleExtract: GoogleExtractOutput | null,
): Array<{
  dayOfWeek: number
  hour: number
  occupancyPercent: number
}> {
  const dayIndexMap: Record<string, number> = {
    sun: 0,
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6,
  }

  const rows: Array<{
    dayOfWeek: number
    hour: number
    occupancyPercent: number
  }> = []

  for (const day of googleExtract?.popular_times?.days ?? []) {
    const dayKey = normalizeText(day?.day)
    const dayOfWeek = dayKey ? dayIndexMap[dayKey] : undefined
    if (dayOfWeek == null) {
      continue
    }

    for (const entry of day?.entries ?? []) {
      if (entry?.kind !== 'hour') {
        continue
      }

      const hour = typeof entry.hour === 'number' ? entry.hour : null
      const percent = typeof entry.percent === 'number' ? entry.percent : null
      if (hour == null || percent == null) {
        continue
      }

      rows.push({
        dayOfWeek,
        hour,
        occupancyPercent: percent,
      })
    }
  }

  return rows
}

export async function loadMergedStoreSeedUnits(
  input: {
    limit?: number
    paths?: Partial<MergedStoreAdapterPaths>
    storeDirNames?: string[]
    useBundledInputs?: boolean
  } = {},
): Promise<MergedStoreSeedUnit[]> {
  const storeDirNames =
    input.storeDirNames ?? (await listMergedStoreSeedSources(input.paths))
  const limitedStoreDirNames =
    typeof input.limit === 'number'
      ? storeDirNames.slice(0, input.limit)
      : storeDirNames

  return Promise.all(
    limitedStoreDirNames.map((storeDirName) =>
      loadMergedStoreSeedUnit(storeDirName, input.paths, {
        useBundledInputs: input.useBundledInputs,
      }),
    ),
  )
}

async function resolveCleanupImagesDir(
  storeDirName: string,
  cleanupImagesRoot: string,
): Promise<string> {
  const candidates = Array.from(
    new Set([storeDirName, storeDirName.replaceAll('_', '-')]),
  )

  for (const candidate of candidates) {
    const dirPath = path.join(cleanupImagesRoot, candidate)
    if (await pathExists(dirPath)) {
      return dirPath
    }
  }

  throw new Error(`Could not find cleanup image directory for ${storeDirName}`)
}

async function collectGoogleMainImages(
  googleImagesDir: string,
): Promise<ImportAssetRef[]> {
  if (!(await pathExists(googleImagesDir))) {
    return []
  }

  const entries = await readdir(googleImagesDir, { withFileTypes: true })
  return entries
    .filter((entry: Dirent) => entry.isFile() && !entry.name.endsWith('.json'))
    .map((entry: Dirent) => ({
      absolutePath: path.join(googleImagesDir, entry.name),
      category: 'main' as const,
      extension: path.extname(entry.name).replace(/^\./, '').toLowerCase(),
      fileName: entry.name,
      fileStem: path.basename(entry.name, path.extname(entry.name)),
      relativePath: path.join('google', entry.name),
    }))
    .sort((left: ImportAssetRef, right: ImportAssetRef) =>
      left.fileName.localeCompare(right.fileName),
    )
}

async function collectCleanupAssets(cleanupImagesDir: string): Promise<{
  byCategory: Record<ImportAssetCategory, ImportAssetRef[]>
}> {
  const categories: ImportAssetCategory[] = ['main', 'menu', 'seat']
  const byCategory: Record<ImportAssetCategory, ImportAssetRef[]> = {
    main: [],
    menu: [],
    seat: [],
  }

  await Promise.all(
    categories.map(async (category) => {
      const categoryDir = path.join(cleanupImagesDir, category)
      if (!(await pathExists(categoryDir))) {
        byCategory[category] = []
        return
      }

      const entries = await readdir(categoryDir, { withFileTypes: true })
      byCategory[category] = entries
        .filter((entry: Dirent) => entry.isFile())
        .map((entry: Dirent) =>
          buildAssetRef(cleanupImagesDir, category, entry.name),
        )
        .sort((left: ImportAssetRef, right: ImportAssetRef) =>
          left.fileName.localeCompare(right.fileName),
        )
    }),
  )

  return {
    byCategory,
  }
}

function buildAssetRef(
  cleanupImagesDir: string,
  category: ImportAssetCategory,
  fileName: string,
): ImportAssetRef {
  return {
    absolutePath: path.join(cleanupImagesDir, category, fileName),
    category,
    extension: path.extname(fileName).replace(/^\./, '').toLowerCase(),
    fileName,
    fileStem: path.basename(fileName, path.extname(fileName)),
    relativePath: path.join(category, fileName),
  }
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await readFile(filePath, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath)
    return true
  } catch {
    return false
  }
}

function normalizeText(value: unknown) {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text.length > 0 ? text : null
}

function normalizeImageStem(value: string | null | undefined): string | null {
  const normalized = normalizeText(value)
  if (!normalized) {
    return null
  }

  return normalized.replace(/\.[a-z0-9]+$/i, '')
}

function normalizeAddress(value: unknown): {
  address_country?: string | null
  address_locality?: string | null
  address_region?: string | null
  postal_code?: string | null
  street_address?: string | null
} | null {
  if (!value || typeof value !== 'object') {
    return null
  }

  const address = value as Record<string, unknown>
  return {
    address_country: normalizeText(address.address_country),
    address_locality: normalizeText(address.address_locality),
    address_region: normalizeText(address.address_region),
    postal_code: normalizeText(address.postal_code),
    street_address: normalizeText(address.street_address),
  }
}

function ensureLocalizedText(
  value?: LocalizedTextSeed | null,
): LocalizedTextSeed {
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

function normalizeDayOfWeek(value: unknown): string | null {
  if (typeof value === 'string') {
    const text = value.trim()
    return text.length > 0 ? text : null
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value)
  }

  return null
}

function resolveStoreSlug(
  storePayload: Partial<DataizationStorePayload>,
  storeRef: StoreRefSeed,
  storeDirName: string,
) {
  const tabelogStoreId =
    normalizeText(storePayload.tabelog_store_id) ??
    normalizeText(storeRef.tabelog_store_id)
  if (tabelogStoreId) {
    return tabelogStoreId
  }

  const payloadSlug = normalizeText(storePayload.slug)
  if (payloadSlug) {
    return payloadSlug.replace(/^tabelog-/, '')
  }

  return storeDirName
}
