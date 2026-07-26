import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSnapshotData } from './snapshot-data.worker'
import { resolveLatestDatedDirectory } from '../utils/input-data-root'

type BundleInputDataRunOptions = {
  bundleKey?: string
  end?: number
  start?: number
  storeDirNames?: string[]
}

type GoogleExtractPayload = {
  store_ref?: {
    tabelog_store_id?: string | null
  } | null
  tabelog_store_id?: string | null
}

type DataizationStorePayload = {
  tabelog_store_id?: string | null
}

type StoreBundleItem = {
  storeDirName: string
  tabelogStoreId: string | null
}

type BundleManifest = {
  bundle_key?: string
  datasets?: Record<
    string,
    {
      target_run?: string
    }
  >
  timestamp?: string
}

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const REPO_ROOT = path.resolve(dirname, '../../../../')
const BUNDLED_OUTPUTS_ROOT = path.join(REPO_ROOT, 'crawler/outputs/bundled')
const AI_INPUT_BUNDLE_ROOT = path.join(REPO_ROOT, 'apps/ai/inputs/bundle')

export async function runBundleInputDataWorker(options: BundleInputDataRunOptions = {}) {
  const bundleSourceRoot = await resolveBundleSourceRoot(options.bundleKey)
  if (!bundleSourceRoot) {
    throw new Error(`Missing bundled crawling source under ${BUNDLED_OUTPUTS_ROOT}`)
  }

  const bundleKey = path.basename(bundleSourceRoot)
  const manifest = await readJsonFile<BundleManifest | null>(path.join(bundleSourceRoot, 'manifest.json'), null)
  const dataizationRoot = await resolveBundledDatasetRunRoot(bundleSourceRoot, 'dataization', manifest)
  const extractRoot = await resolveBundledDatasetRunRoot(bundleSourceRoot, 'extract', manifest)
  const googleExtractRoot = await resolveBundledDatasetRunRoot(bundleSourceRoot, 'google_extract', manifest)

  if (!dataizationRoot) {
    throw new Error(`Missing bundled dataization run under ${bundleSourceRoot}`)
  }

  if (!extractRoot) {
    throw new Error(`Missing bundled extract run under ${bundleSourceRoot}`)
  }

  const bundleOutputRoot = path.join(AI_INPUT_BUNDLE_ROOT, bundleKey)
  const inputDataRoot = path.join(bundleOutputRoot, 'input-data')
  const snapshotRoot = path.join(bundleOutputRoot, 'snapshot')
  const startedAt = new Date().toISOString()

  await rm(bundleOutputRoot, { force: true, recursive: true })
  await mkdir(inputDataRoot, { recursive: true })
  await mkdir(snapshotRoot, { recursive: true })

  const googleExtractIndex = googleExtractRoot
    ? await buildGoogleExtractIndex(googleExtractRoot)
    : new Map<string, string>()
  const stores = await selectStores({
    dataizationRoot,
    options,
  })

  console.log('[bundle-input-data] worker started', {
    bundleKey,
    bundleSourceRoot,
    dataizationRoot,
    extractRoot,
    googleExtractRoot,
    inputDataRoot,
    snapshotRoot,
    selectedStores: stores.length,
    start: options.start ?? 0,
    end: options.end ?? null,
    stores: options.storeDirNames ?? [],
  })

  for (const store of stores) {
    const storeOutputDir = path.join(inputDataRoot, store.storeDirName)
    await mkdir(storeOutputDir, { recursive: true })

    const dataizationDir = path.join(dataizationRoot, store.storeDirName)
    const extractDir = path.join(extractRoot, store.storeDirName)
    const googleExtractFile = store.tabelogStoreId
      ? googleExtractIndex.get(store.tabelogStoreId) ?? null
      : null

    await copyIfExists(path.join(dataizationDir, 'store.payload.json'), path.join(storeOutputDir, 'store.payload.json'))
    await copyIfExists(
      path.join(dataizationDir, 'menu_groups.payload.json'),
      path.join(storeOutputDir, 'menu_groups.payload.json'),
    )
    await copyIfExists(path.join(dataizationDir, 'menus.payload.json'), path.join(storeOutputDir, 'menus.payload.json'))
    await copyIfExists(
      path.join(dataizationDir, 'payments.payload.json'),
      path.join(storeOutputDir, 'payments.payload.json'),
    )
    await copyIfExists(path.join(dataizationDir, 'ratings.payload.json'), path.join(storeOutputDir, 'ratings.payload.json'))
    await copyIfExists(path.join(dataizationDir, 'seats.payload.json'), path.join(storeOutputDir, 'seats.payload.json'))
    await copyIfExists(
      path.join(dataizationDir, 'store_opening_hours.payload.json'),
      path.join(storeOutputDir, 'store_opening_hours.payload.json'),
    )
    await copyIfExists(
      path.join(dataizationDir, 'store_price_range.payload.json'),
      path.join(storeOutputDir, 'store_price_range.payload.json'),
    )
    await copyIfExists(path.join(extractDir, 'reviews.json'), path.join(storeOutputDir, 'tabelog_reviews.json'))

    if (googleExtractFile) {
      await copyIfExists(googleExtractFile, path.join(storeOutputDir, 'google_extract.json'))
    }

    await writeJson(path.join(storeOutputDir, 'manifest.json'), {
      generated_at: startedAt,
      bundle: {
        bundle_key: bundleKey,
        bundle_source_root: toRelativeIfPresent(bundleSourceRoot),
      },
      source: {
        dataization_root: dataizationRoot,
        extract_root: extractRoot,
        google_extract_root: googleExtractRoot,
      },
      store: {
        store_dir_name: store.storeDirName,
        tabelog_store_id: store.tabelogStoreId,
      },
      files: {
        store_payload: toRelativeIfPresent(path.join(dataizationDir, 'store.payload.json')),
        menu_groups_payload: toRelativeIfPresent(path.join(dataizationDir, 'menu_groups.payload.json')),
        menus_payload: toRelativeIfPresent(path.join(dataizationDir, 'menus.payload.json')),
        payments_payload: toRelativeIfPresent(path.join(dataizationDir, 'payments.payload.json')),
        ratings_payload: toRelativeIfPresent(path.join(dataizationDir, 'ratings.payload.json')),
        seats_payload: toRelativeIfPresent(path.join(dataizationDir, 'seats.payload.json')),
        store_opening_hours_payload: toRelativeIfPresent(
          path.join(dataizationDir, 'store_opening_hours.payload.json'),
        ),
        store_price_range_payload: toRelativeIfPresent(
          path.join(dataizationDir, 'store_price_range.payload.json'),
        ),
        tabelog_reviews: toRelativeIfPresent(path.join(extractDir, 'reviews.json')),
        google_extract: googleExtractFile ? toRelativeIfPresent(googleExtractFile) : null,
      },
    })
  }

  await writeJson(path.join(inputDataRoot, 'manifest.json'), {
    generated_at: startedAt,
    bundle_key: bundleKey,
    bundle_source_root: toRelativeIfPresent(bundleSourceRoot),
    input_roots: {
      dataization: dataizationRoot,
      extract: extractRoot,
      google_extract: googleExtractRoot,
    },
    stores: stores.map((store) => ({
      output_dir: store.storeDirName,
      tabelog_store_id: store.tabelogStoreId,
    })),
    total_stores: stores.length,
  })

  const snapshotResult = await buildSnapshotData({
    inputRunDir: inputDataRoot,
    options,
    outputRunDir: snapshotRoot,
  })

  const result = {
    bundleKey,
    inputDataRoot,
    snapshotRoot,
    stores: stores.length,
    snapshotStores: snapshotResult.stores,
  }

  console.log('[bundle-input-data] worker completed', result)
  return result
}

async function resolveBundleSourceRoot(bundleKey?: string): Promise<string | null> {
  if (bundleKey) {
    const target = path.join(BUNDLED_OUTPUTS_ROOT, bundleKey)
    try {
      const targetStat = await stat(target)
      return targetStat.isDirectory() ? target : null
    } catch {
      return null
    }
  }

  try {
    const entries = await readdir(BUNDLED_OUTPUTS_ROOT, { withFileTypes: true })
    const dirs = await Promise.all(
      entries
        .filter((entry) => entry.isDirectory())
        .map(async (entry) => {
          const fullPath = path.join(BUNDLED_OUTPUTS_ROOT, entry.name)
          const entryStat = await stat(fullPath)
          return {
            fullPath,
            mtimeMs: entryStat.mtimeMs,
          }
        }),
    )

    const latest = dirs.sort((left, right) => right.mtimeMs - left.mtimeMs)[0]
    return latest?.fullPath ?? null
  } catch {
    return null
  }
}

async function resolveBundledDatasetRunRoot(
  bundleSourceRoot: string,
  datasetName: string,
  manifest: BundleManifest | null,
): Promise<string | null> {
  const datasetRoot = path.join(bundleSourceRoot, datasetName)
  const targetRun = normalizeText(manifest?.datasets?.[datasetName]?.target_run)

  if (targetRun) {
    const runRoot = path.join(datasetRoot, targetRun)
    try {
      const runStat = await stat(runRoot)
      if (runStat.isDirectory()) {
        return runRoot
      }
    } catch {
      // Fall through to latest dated dir.
    }
  }

  return resolveLatestDatedDirectory(datasetRoot)
}

async function selectStores(args: {
  dataizationRoot: string
  options: BundleInputDataRunOptions
}): Promise<StoreBundleItem[]> {
  const { dataizationRoot, options } = args
  const entries = await readdir(dataizationRoot, { withFileTypes: true })
  const dirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  const filtered = options.storeDirNames?.length
    ? dirNames.filter((name) => options.storeDirNames?.includes(name))
    : dirNames
  const start = options.start == null || options.start < 1 ? 1 : options.start
  const end =
    options.end == null || options.end < 1 ? filtered.length : Math.min(options.end, filtered.length)
  const selected = filtered.slice(start - 1, end)

  return Promise.all(
    selected.map(async (storeDirName) => {
      const storePayload = await readJsonFile<DataizationStorePayload>(
        path.join(dataizationRoot, storeDirName, 'store.payload.json'),
        {},
      )

      return {
        storeDirName,
        tabelogStoreId: normalizeText(storePayload.tabelog_store_id),
      } satisfies StoreBundleItem
    }),
  )
}

async function buildGoogleExtractIndex(rootDir: string): Promise<Map<string, string>> {
  const entries = await readdir(rootDir, { withFileTypes: true })
  const files = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
  const index = new Map<string, string>()

  for (const entry of files) {
    const filePath = path.join(rootDir, entry.name)
    const payload = await readJsonFile<GoogleExtractPayload | null>(filePath, null)
    const tabelogStoreId =
      normalizeText(payload?.tabelog_store_id) ?? normalizeText(payload?.store_ref?.tabelog_store_id)

    if (tabelogStoreId) {
      index.set(tabelogStoreId, filePath)
    }
  }

  return index
}

async function copyIfExists(sourcePath: string, targetPath: string): Promise<void> {
  try {
    await cp(sourcePath, targetPath)
  } catch {
    // Ignore missing optional files.
  }
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await writeFile(filePath, JSON.stringify(value, null, 2), 'utf-8')
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await readFile(filePath, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function normalizeText(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const text = value.trim()
  return text.length > 0 ? text : null
}

function toRelativeIfPresent(filePath: string): string | null {
  return path.relative(REPO_ROOT, filePath)
}
