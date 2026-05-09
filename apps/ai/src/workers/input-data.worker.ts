import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

type InputDataRunOptions = {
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
  slug?: string | null
  tabelog_store_id?: string | null
}

type StoreBundleItem = {
  storeDirName: string
  tabelogStoreId: string | null
}

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const REPO_ROOT = path.resolve(dirname, '../../../../')
const DATAIZATION_ROOT = path.join(REPO_ROOT, 'crawler/outputs/dataization')
const EXTRACT_ROOT = path.join(REPO_ROOT, 'crawler/outputs/extract')
const GOOGLE_EXTRACT_ROOT = path.join(REPO_ROOT, 'crawler/outputs/google_extract')
const INPUTS_ROOT = path.join(REPO_ROOT, 'apps/ai/inputs')
const INPUT_DATA_ROOT = path.join(INPUTS_ROOT, 'input_data')
const SNAPSHOT_ROOT = path.join(INPUTS_ROOT, 'snapshot')

export async function runInputDataWorker(options: InputDataRunOptions = {}) {
  const startedAt = new Date().toISOString()
  const dataizationRoot = await resolveLatestDatedDirectory(DATAIZATION_ROOT)
  const extractRoot = await resolveLatestDatedDirectory(EXTRACT_ROOT)
  const googleExtractRoot = await resolveLatestDatedDirectory(GOOGLE_EXTRACT_ROOT)

  if (!dataizationRoot) {
    throw new Error(`Missing dataization run under ${DATAIZATION_ROOT}`)
  }

  if (!extractRoot) {
    throw new Error(`Missing extract run under ${EXTRACT_ROOT}`)
  }

  await mkdir(SNAPSHOT_ROOT, { recursive: true })
  const runDir = await createRunDir(INPUT_DATA_ROOT)
  const googleExtractIndex = googleExtractRoot
    ? await buildGoogleExtractIndex(googleExtractRoot)
    : new Map<string, string>()
  const stores = await selectStores({
    dataizationRoot,
    options,
  })

  let written = 0

  console.log('[input-data] worker started', {
    dataizationRoot,
    extractRoot,
    googleExtractRoot,
    outputRoot: runDir,
    snapshotRoot: SNAPSHOT_ROOT,
    selectedStores: stores.length,
    start: options.start ?? 0,
    end: options.end ?? null,
    stores: options.storeDirNames ?? [],
  })

  for (const store of stores) {
    const storeOutputDir = path.join(runDir, store.storeDirName)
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

    written += 1
    console.log('[input-data] bundled store', {
      storeDirName: store.storeDirName,
      tabelogStoreId: store.tabelogStoreId,
      googleExtract: Boolean(googleExtractFile),
    })
  }

  await writeJson(path.join(runDir, 'manifest.json'), {
    generated_at: startedAt,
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

  const result = {
    outputRoot: runDir,
    stores: stores.length,
    written,
  }

  console.log('[input-data] worker completed', result)
  return result
}

async function selectStores({
  dataizationRoot,
  options,
}: {
  dataizationRoot: string
  options: InputDataRunOptions
}): Promise<StoreBundleItem[]> {
  const entries = await readdir(dataizationRoot, { withFileTypes: true })
  const dirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  const filtered = options.storeDirNames?.length
    ? dirNames.filter((name) => options.storeDirNames?.includes(name))
    : dirNames
  const start = options.start ?? 0
  const end = options.end == null ? filtered.length : Math.min(options.end, filtered.length)
  const selected = filtered.slice(start, end)

  const stores = await Promise.all(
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

  return stores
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

async function createRunDir(rootDir: string): Promise<string> {
  await mkdir(rootDir, { recursive: true })
  const timestamp = formatTimestamp(new Date())
  const runDir = path.join(rootDir, timestamp)
  await mkdir(runDir, { recursive: true })
  return runDir
}

async function resolveLatestDatedDirectory(rootDir: string): Promise<string | null> {
  try {
    const entries = await readdir(rootDir, { withFileTypes: true })
    const datedDirs = entries
      .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort()

    if (datedDirs.length === 0) {
      return null
    }

    return path.join(rootDir, datedDirs[datedDirs.length - 1] as string)
  } catch {
    return null
  }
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

function formatTimestamp(date: Date): string {
  const year = String(date.getFullYear())
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  const second = String(date.getSeconds()).padStart(2, '0')
  return `${year}${month}${day}_${hour}${minute}${second}`
}

function toRelativeIfPresent(filePath: string): string | null {
  return path.relative(REPO_ROOT, filePath)
}
