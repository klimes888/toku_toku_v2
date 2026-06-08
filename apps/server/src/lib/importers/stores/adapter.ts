import { createHash } from 'node:crypto'
import type { Dirent } from 'node:fs'
import { access, readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type {
  ExtractMenuPayload,
  ExtractMenuRecord,
  ExtractReviewRecord,
  ExtractReviewsPayload,
  ExtractStorePayload,
  ImportAdapterPaths,
  ImportAssetCategory,
  ImportAssetRef,
  RichTextSegment,
  StoreImportGroupInput,
  StoreImportMenuInput,
  StoreImportReviewInput,
  StoreImportSourcePaths,
  StoreImportUnit,
} from './types'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const DEFAULT_REPO_ROOT = path.resolve(dirname, '../../../../../../')

export function getDefaultImportAdapterPaths(): ImportAdapterPaths {
  return {
    cleanupImagesRoot: path.join(
      DEFAULT_REPO_ROOT,
      'crawler/outputs/cleanup-images',
    ),
    extractRoot: path.join(DEFAULT_REPO_ROOT, 'crawler/outputs/extract'),
    repoRoot: DEFAULT_REPO_ROOT,
  }
}

export async function listStoreImportSources(
  paths: Partial<ImportAdapterPaths> = {},
): Promise<string[]> {
  const resolvedPaths = resolveImportAdapterPaths(paths)
  const extractRoot = await resolveLatestRunRoot(resolvedPaths.extractRoot)
  const entries = await readdir(extractRoot, { withFileTypes: true })

  return entries
    .filter((entry: Dirent) => entry.isDirectory())
    .map((entry: Dirent) => entry.name)
    .sort()
}

export async function loadStoreImportUnit(
  storeDirName: string,
  paths: Partial<ImportAdapterPaths> = {},
): Promise<StoreImportUnit> {
  const resolvedPaths = resolveImportAdapterPaths(paths)
  const sourcePaths = await resolveStoreImportSourcePaths(
    storeDirName,
    resolvedPaths,
  )

  const [storePayload, menuPayload, reviewsPayload, assets] = await Promise.all(
    [
      readJsonFile<ExtractStorePayload>(sourcePaths.storeFile),
      readJsonFile<ExtractMenuPayload>(sourcePaths.menuFile),
      readJsonFile<ExtractReviewsPayload>(sourcePaths.reviewsFile),
      collectAssets(sourcePaths.cleanupImagesDir),
    ],
  )

  const groups = buildMenuGroups(storePayload.store.store_id, menuPayload.menu)
  const menus = buildMenus(
    storePayload.store.store_id,
    menuPayload.menu,
    assets.byStem,
  )
  const reviews = buildReviews(
    storePayload.store.store_id,
    reviewsPayload.comments,
  )
  const crawledAt =
    menuPayload.crawl?.crawled_at ??
    reviewsPayload.crawl?.crawled_at ??
    storePayload.store.crawl?.crawled_at ??
    null

  return {
    assets,
    crawl: {
      crawledAt,
    },
    groups,
    menus,
    paths: sourcePaths,
    raw: {
      menu: menuPayload,
      reviews: reviewsPayload,
      store: storePayload,
    },
    reviews,
    store: storePayload.store,
    storeDirName,
    storeId: storePayload.store.store_id,
    storeSlug: buildStableId(storePayload.store.store_id),
  }
}

export async function loadStoreImportUnits(
  input: {
    limit?: number
    paths?: Partial<ImportAdapterPaths>
    storeDirNames?: string[]
  } = {},
): Promise<StoreImportUnit[]> {
  const storeDirNames =
    input.storeDirNames ?? (await listStoreImportSources(input.paths))
  const limitedStoreDirNames =
    typeof input.limit === 'number'
      ? storeDirNames.slice(0, input.limit)
      : storeDirNames

  return Promise.all(
    limitedStoreDirNames.map((storeDirName) =>
      loadStoreImportUnit(storeDirName, input.paths),
    ),
  )
}

export function resolveImportAdapterPaths(
  paths: Partial<ImportAdapterPaths> = {},
): ImportAdapterPaths {
  const defaults = getDefaultImportAdapterPaths()

  return {
    cleanupImagesRoot: paths.cleanupImagesRoot ?? defaults.cleanupImagesRoot,
    extractRoot: paths.extractRoot ?? defaults.extractRoot,
    repoRoot: paths.repoRoot ?? defaults.repoRoot,
  }
}

export async function resolveStoreImportSourcePaths(
  storeDirName: string,
  paths: Partial<ImportAdapterPaths> = {},
): Promise<StoreImportSourcePaths> {
  const resolvedPaths = resolveImportAdapterPaths(paths)
  const [extractRoot, cleanupImagesRoot] = await Promise.all([
    resolveLatestRunRoot(resolvedPaths.extractRoot),
    resolveLatestRunRoot(resolvedPaths.cleanupImagesRoot),
  ])
  const storeDir = path.join(extractRoot, storeDirName)
  const assetDirName = await resolveCleanupAssetDirName(
    storeDirName,
    cleanupImagesRoot,
  )
  const cleanupImagesDir = path.join(cleanupImagesRoot, assetDirName)

  await Promise.all([
    ensurePathExists(storeDir, `${storeDirName} extract directory`),
    ensurePathExists(
      cleanupImagesDir,
      `${storeDirName} cleanup image directory`,
    ),
    ensurePathExists(
      path.join(storeDir, 'store.json'),
      `${storeDirName} store.json`,
    ),
    ensurePathExists(
      path.join(storeDir, 'menu.json'),
      `${storeDirName} menu.json`,
    ),
    ensurePathExists(
      path.join(storeDir, 'reviews.json'),
      `${storeDirName} reviews.json`,
    ),
  ])

  return {
    assetDirName,
    cleanupImagesDir,
    menuFile: path.join(storeDir, 'menu.json'),
    reviewsFile: path.join(storeDir, 'reviews.json'),
    storeDirName,
    storeFile: path.join(storeDir, 'store.json'),
  }
}

async function resolveLatestRunRoot(rootDir: string): Promise<string> {
  if (!(await pathExists(rootDir))) {
    return rootDir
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
    return rootDir
  }

  const latestDir = datedDirs[datedDirs.length - 1]
  return latestDir ? path.join(rootDir, latestDir) : rootDir
}

function buildMenuGroups(
  storeId: string,
  records: ExtractMenuRecord[],
): StoreImportGroupInput[] {
  const groups = new Map<string, StoreImportGroupInput>()

  records.forEach((record, index) => {
    const groupName = normalizeText(record.group)
    if (!groupName) {
      return
    }

    const description = normalizeRichText(record.group_description)
    const key = buildStableId(
      storeId,
      groupName,
      stringifyRichText(description),
    )
    if (groups.has(key)) {
      return
    }

    groups.set(key, {
      description,
      key,
      name: groupName,
      order: index,
      slug: key,
    })
  })

  return Array.from(groups.values())
}

function buildMenus(
  storeId: string,
  records: ExtractMenuRecord[],
  assetsByStem: Record<string, ImportAssetRef[]>,
): StoreImportMenuInput[] {
  return records.map((record, index) => {
    const groupName = normalizeText(record.group)
    const description = normalizeText(record.description)
    const title = normalizeText(record.title) ?? `untitled-menu-${index + 1}`
    const priceText = normalizeText(record.price)
    const imageStem = normalizeImageStem(record.image_url)
    const groupKey = groupName
      ? buildStableId(
          storeId,
          groupName,
          stringifyRichText(normalizeRichText(record.group_description)),
        )
      : null

    return {
      currency: 'JPY',
      description,
      groupKey,
      image: imageStem ? (assetsByStem[imageStem]?.[0] ?? null) : null,
      imageStem,
      isSignature: Boolean(record.is_signature),
      key: buildStableId(
        storeId,
        record.type ?? 'menu',
        groupName ?? '',
        title,
        priceText ?? '',
        imageStem ?? '',
      ),
      order: index,
      priceAmount: parsePriceAmount(priceText),
      priceNote: normalizeText(record.including_tax),
      priceText,
      raw: record,
      title,
      type: normalizeMenuType(record.type),
    }
  })
}

function buildReviews(
  storeId: string,
  records: ExtractReviewRecord[],
): StoreImportReviewInput[] {
  return records.map((record, index) => ({
    key: buildStableId(
      storeId,
      record.review_id ?? '',
      record.user_name ?? '',
      record.visit_date ?? '',
      String(index),
    ),
    raw: record,
    reviewId: normalizeText(record.review_id),
  }))
}

async function collectAssets(
  cleanupImagesDir: string,
): Promise<StoreImportUnit['assets']> {
  const categories: ImportAssetCategory[] = ['main', 'menu', 'seat']
  const byCategory: Record<ImportAssetCategory, ImportAssetRef[]> = {
    main: [],
    menu: [],
    seat: [],
  }
  const byStem: Record<string, ImportAssetRef[]> = {}

  await Promise.all(
    categories.map(async (category) => {
      const categoryDir = path.join(cleanupImagesDir, category)
      if (!(await pathExists(categoryDir))) {
        byCategory[category] = []
        return
      }

      const entries = await readdir(categoryDir, { withFileTypes: true })
      const files = entries
        .filter((entry: Dirent) => entry.isFile())
        .map((entry: Dirent) =>
          buildAssetRef(cleanupImagesDir, category, entry.name),
        )
        .sort((left: ImportAssetRef, right: ImportAssetRef) =>
          left.fileName.localeCompare(right.fileName),
        )

      byCategory[category] = files

      files.forEach((asset: ImportAssetRef) => {
        byStem[asset.fileStem] = [...(byStem[asset.fileStem] ?? []), asset]
      })
    }),
  )

  return {
    byCategory,
    byStem,
  }
}

function buildAssetRef(
  cleanupImagesDir: string,
  category: ImportAssetCategory,
  fileName: string,
): ImportAssetRef {
  const absolutePath = path.join(cleanupImagesDir, category, fileName)
  const extension = path.extname(fileName).replace(/^\./, '').toLowerCase()

  return {
    absolutePath,
    category,
    extension,
    fileName,
    fileStem: path.basename(fileName, path.extname(fileName)),
    relativePath: path.join(category, fileName),
  }
}

async function resolveCleanupAssetDirName(
  storeDirName: string,
  cleanupImagesRoot: string,
): Promise<string> {
  const candidates = Array.from(
    new Set([storeDirName, storeDirName.replaceAll('_', '-')]),
  )

  for (const candidate of candidates) {
    if (await pathExists(path.join(cleanupImagesRoot, candidate))) {
      return candidate
    }
  }

  throw new Error(`Could not find cleanup image directory for ${storeDirName}`)
}

async function readJsonFile<T>(filePath: string): Promise<T> {
  const raw = await readFile(filePath, 'utf-8')
  return JSON.parse(raw) as T
}

async function ensurePathExists(
  targetPath: string,
  label: string,
): Promise<void> {
  if (!(await pathExists(targetPath))) {
    throw new Error(`Missing ${label}: ${targetPath}`)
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

function normalizeMenuType(
  value: string | null | undefined,
): 'food' | 'party' | 'drink' | 'info' {
  if (value === 'info') {
    return 'info'
  }
  if (value === 'party') {
    return 'party'
  }

  if (value === 'drink') {
    return 'drink'
  }

  return 'food'
}

function normalizeText(value: string | null | undefined): string | null {
  const normalized = value?.trim()
  return normalized ? normalized : null
}

function normalizeRichText(
  value: RichTextSegment[] | null | undefined,
): RichTextSegment[] {
  return Array.isArray(value)
    ? value.filter((segment) => segment && typeof segment === 'object')
    : []
}

function normalizeImageStem(value: string | null | undefined): string | null {
  const normalized = normalizeText(value)
  if (!normalized) {
    return null
  }

  return normalized.replace(/\.[a-z0-9]+$/i, '')
}

function parsePriceAmount(priceText: string | null): number | null {
  if (!priceText) {
    return null
  }

  const numeric = priceText.replace(/[^\d]/g, '')
  return numeric ? Number(numeric) : null
}

function stringifyRichText(value: RichTextSegment[]): string {
  return value
    .map((segment) => normalizeText(segment.text) ?? '')
    .filter(Boolean)
    .join('\n')
}

function buildStableId(...parts: string[]): string {
  return createHash('sha1').update(parts.join('::')).digest('hex').slice(0, 16)
}
