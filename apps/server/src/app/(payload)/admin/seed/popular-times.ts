import { access, readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Payload, PayloadRequest } from 'payload'

import {
  loadMergedStoreSeedUnits,
} from '@/lib/importers/stores'
import { resolveCrawlingSeedSource, type CrawlingSeedSource, shouldUseBundledInputs } from './source'
import type {
  GoogleExtractOutput,
} from '@/lib/importers/stores/types'
import type { PopularTime, Store } from '../../../../payload-types'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const REPO_ROOT = path.resolve(dirname, '../../../../../../..')
const INPUTS_ROOT = path.join(REPO_ROOT, 'apps/server/src/inputs')
const GOOGLE_EXTRACT_ROOT = path.join(
  REPO_ROOT,
  'crawler/outputs/google_extract',
)

const STORES_COLLECTION = 'stores'
const POPULAR_TIMES_COLLECTION = 'popular-times'

type ExistingStoreDoc = Pick<
  Store,
  'id' | 'slug' | 'tabelog_store_id' | 'tenant_id'
>
type ExistingPopularTimeDoc = Pick<
  PopularTime,
  'day_of_week' | 'hour' | 'id' | 'occupancy_percent' | 'store'
>

type PopularTimeSeedRow = {
  dayOfWeek: number
  hour: number
  occupancyPercent: number
}

type PopularTimeSeedStore = {
  slug: string | null
  storeDirName: string
  tabelogStoreId: string | null
  rows: PopularTimeSeedRow[]
}

export const seedPopularTimes = async ({
  payload,
  req,
  source,
}: {
  payload: Payload
  req: PayloadRequest
  source?: CrawlingSeedSource
}) => {
  const resolvedSource = resolveCrawlingSeedSource({ req, value: source })
  const { rootDir, stores } = await loadGoogleExtractPopularTimes(resolvedSource)
  const allUnits = await loadMergedStoreSeedUnits({
    useBundledInputs: shouldUseBundledInputs(resolvedSource),
  })
  const storeKeys = new Set(allUnits.map((unit) => unit.store.slug))
  const eligibleStores = stores.filter((store) =>
    store.slug ? storeKeys.has(store.slug) : false,
  )
  const storeMap = await loadExistingStores(
    payload,
    eligibleStores,
  )
  const storesWithRows = eligibleStores.filter((store) => store.rows.length > 0)
  const matchedStoreCount = storesWithRows.filter((store) => {
    const tabelogStoreId = normalizeText(store.tabelogStoreId)
    const slug = normalizeText(store.slug)
    return (
      (tabelogStoreId
        ? storeMap.byTabelogStoreId.has(tabelogStoreId)
        : false) || (slug ? storeMap.bySlug.has(slug) : false)
    )
  }).length
  const missingStoresSample = storesWithRows
    .filter((store) => {
      const tabelogStoreId = normalizeText(store.tabelogStoreId)
      const slug = normalizeText(store.slug)
      return !(
        (tabelogStoreId
          ? storeMap.byTabelogStoreId.has(tabelogStoreId)
          : false) || (slug ? storeMap.bySlug.has(slug) : false)
      )
    })
    .slice(0, 10)
    .map((store) => ({
      rows: store.rows.length,
      storeDirName: store.storeDirName,
      tabelog_store_id: store.tabelogStoreId,
    }))

  payload.logger.info({
    collection: POPULAR_TIMES_COLLECTION,
    googleExtractRoot: rootDir,
    matchedStores: matchedStoreCount,
    storesInDbBySlug: storeMap.bySlug.size,
    storesInDbByTabelogStoreId: storeMap.byTabelogStoreId.size,
    storesWithPopularTimes: storesWithRows.length,
    storesWithSourceFiles: stores.length,
    unmatchedStoresSample: missingStoresSample,
  })

  let created = 0
  let updated = 0
  let skipped = 0

  for (const store of stores) {
    if (store.slug && !storeKeys.has(store.slug)) {
      skipped += 1
      continue
    }
    if (store.rows.length === 0) {
      skipped += 1
      continue
    }

    const storeDoc =
      (store.tabelogStoreId
        ? storeMap.byTabelogStoreId.get(store.tabelogStoreId)
        : null) ??
      (store.slug ? storeMap.bySlug.get(store.slug) : null) ??
      null

    if (!storeDoc) {
      skipped += 1
      payload.logger.warn({
        message: 'Skipping popular-times seed because store was not found',
        storeDirName: store.storeDirName,
        tabelog_store_id: store.tabelogStoreId,
      })
      continue
    }

    const storeId = toRequiredNumberId(
      storeDoc.id,
      `store:${store.slug ?? store.storeDirName}`,
    )
    const existingRows = await loadExistingPopularTimes(payload, storeId)
    const existingByKey = new Map(
      existingRows.map((row) => [
        buildPopularTimeKey(row.day_of_week, row.hour),
        row,
      ]),
    )
    const popularTimeIds: number[] = []

    for (const row of store.rows) {
      const key = buildPopularTimeKey(row.dayOfWeek, row.hour)
      const existing = existingByKey.get(key) ?? null

      const data = {
        day_of_week: row.dayOfWeek,
        hour: row.hour,
        occupancy_percent: row.occupancyPercent,
        store: storeId,
      }

      if (existing) {
        const persisted = await payload.update({
          collection: POPULAR_TIMES_COLLECTION,
          id: existing.id,
          data,
          depth: 0,
          overrideAccess: true,
          req,
        })
        popularTimeIds.push(
          toRequiredNumberId(persisted.id, `popular-time:${key}`),
        )
        updated += 1
      } else {
        const persisted = await payload.create({
          collection: POPULAR_TIMES_COLLECTION,
          data,
          draft: false,
          depth: 0,
          overrideAccess: true,
          req,
        })
        popularTimeIds.push(
          toRequiredNumberId(persisted.id, `popular-time:${key}`),
        )
        created += 1
      }
    }

    await payload.update({
      collection: STORES_COLLECTION,
      id: storeId,
      data: {
        'popular-times': dedupeNumberIds(popularTimeIds),
      },
      depth: 0,
      overrideAccess: true,
      req,
    })
  }

  payload.logger.info({
    collection: POPULAR_TIMES_COLLECTION,
    created,
    skipped,
    stores: stores.length,
    updated,
  })

  return {
    collection: POPULAR_TIMES_COLLECTION,
    created,
    skipped,
    stores: stores.length,
    updated,
  }
}

async function loadGoogleExtractPopularTimes(
  source: CrawlingSeedSource,
): Promise<{
  rootDir: string | null
  stores: PopularTimeSeedStore[]
}> {
  const rootDir = await resolveGoogleExtractSeedRoot(source)
  if (!rootDir) {
    return {
      rootDir: null,
      stores: [],
    }
  }

  const entries = await readdir(rootDir, { withFileTypes: true })
  const files = entries.filter(
    (entry) => entry.isFile() && entry.name.endsWith('.json'),
  )

  const stores = await Promise.all(
    files.map(async (entry) => {
      const filePath = path.join(rootDir, entry.name)
      const payload = await readJsonFile<GoogleExtractOutput | null>(
        filePath,
        null,
      )
      if (!payload) {
        return null
      }

      const tabelogStoreId =
        normalizeText(payload.tabelog_store_id) ??
        normalizeText(payload.store_ref?.tabelog_store_id)

      return {
        rows: toPopularTimeRows(payload),
        slug: null,
        storeDirName: path.basename(entry.name, '.json'),
        tabelogStoreId,
      } satisfies PopularTimeSeedStore
    }),
  )

  return {
    rootDir,
    stores: stores.filter(
      (store): store is NonNullable<typeof store> => store != null,
    ),
  }
}

async function resolveGoogleExtractSeedRoot(
  source: CrawlingSeedSource,
): Promise<string | null> {
  if (source === 'bundled') {
    const latestBundleDir = await resolveLatestDatedDirectory(INPUTS_ROOT)
    if (latestBundleDir) {
      const bundledGoogleExtract = path.join(latestBundleDir, 'google-extract')
      if (await pathExists(bundledGoogleExtract)) {
        const latestBundledRun =
          await resolveLatestDatedDirectory(bundledGoogleExtract)
        return latestBundledRun ?? bundledGoogleExtract
      }
    }
  }

  const latestCrawlerRun =
    await resolveLatestDatedDirectory(GOOGLE_EXTRACT_ROOT)
  return latestCrawlerRun ?? null
}

function toPopularTimeRows(
  googleExtract: GoogleExtractOutput,
): PopularTimeSeedRow[] {
  const dayIndexMap: Record<string, number> = {
    sun: 0,
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6,
  }

  const rows: PopularTimeSeedRow[] = []

  for (const day of googleExtract.popular_times?.days ?? []) {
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
      if (percent <= 0) {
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

async function loadExistingStores(
  payload: Payload,
  stores: PopularTimeSeedStore[],
): Promise<{
  bySlug: Map<string, ExistingStoreDoc>
  byTabelogStoreId: Map<string, ExistingStoreDoc>
}> {
  const tabelogStoreIds = stores
    .map((store) => normalizeText(store.tabelogStoreId))
    .filter((value): value is string => Boolean(value))
  const slugs = stores
    .map((store) => normalizeText(store.slug))
    .filter((value): value is string => Boolean(value))

  const result = await payload.find({
    collection: STORES_COLLECTION,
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

  const docs = result.docs as ExistingStoreDoc[]

  return {
    bySlug: new Map(
      docs
        .filter((doc): doc is ExistingStoreDoc & { slug: string } =>
          Boolean(normalizeText(doc.slug)),
        )
        .map((doc) => [normalizeText(doc.slug) as string, doc]),
    ),
    byTabelogStoreId: new Map(
      docs
        .filter((doc): doc is ExistingStoreDoc & { tabelog_store_id: string } =>
          Boolean(normalizeText(doc.tabelog_store_id)),
        )
        .map((doc) => [normalizeText(doc.tabelog_store_id) as string, doc]),
    ),
  }
}

async function loadExistingPopularTimes(
  payload: Payload,
  storeId: number,
): Promise<ExistingPopularTimeDoc[]> {
  const result = await payload.find({
    collection: POPULAR_TIMES_COLLECTION,
    depth: 0,
    limit: 500,
    overrideAccess: true,
    pagination: false,
    where: {
      store: {
        equals: storeId,
      },
    },
  })

  return result.docs as ExistingPopularTimeDoc[]
}

async function resolveLatestDatedDirectory(
  rootDir: string,
): Promise<string | null> {
  if (!(await pathExists(rootDir))) {
    return null
  }

  const entries = await readdir(rootDir, { withFileTypes: true })
  const datedDirs = entries
    .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
    .map((entry) => entry.name)
    .sort()

  if (datedDirs.length === 0) {
    return null
  }

  return path.join(rootDir, datedDirs[datedDirs.length - 1] as string)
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

function normalizeText(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const text = value.trim()
  return text.length > 0 ? text : null
}

function toRequiredNumberId(value: number | string, context: string): number {
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(numeric)) {
    throw new Error(`Expected numeric id for ${context}`)
  }
  return numeric
}

function buildPopularTimeKey(
  dayOfWeek: number | null | undefined,
  hour: number | null | undefined,
): string {
  return `${dayOfWeek ?? 'x'}:${hour ?? 'x'}`
}

function dedupeNumberIds(values: number[]): number[] {
  return Array.from(new Set(values))
}
