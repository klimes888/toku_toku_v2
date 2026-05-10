import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createLLMClient } from '../clients/create-llm-client'
import { resolveRange } from '../config/ai.config'
import ENV from '../config/env'
import { CategorizationService } from '../services/categorization.service'
import type {
  CategoryCandidate,
  CategorizationRunOptions,
  CategorizationSummary,
  MenuCategorizationOutput,
  MenuGroupsSeedPayload,
  MenusSeedPayload,
  SeatsSeedPayload,
  SeatCategorizationOutput,
  StoreCategorizationOutput,
  StoreLocationCategorizationOutput,
  StoreSeedPayload,
} from '../types/categorization.types'
import { buildLocationCategories } from '../../../server/src/app/(payload)/admin/seed/data/LocationCategories'
import { drink_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/drink_categories'
import { food_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/food_categories'
import { seat_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/seat_categories'
import { store_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/store_categories'
import { chunkArray } from '../utils/batch'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const REPO_ROOT = path.resolve(AI_ROOT, '../..')
const DEFAULT_DATAIZATION_ROOT = path.join(REPO_ROOT, 'crawler/outputs/dataization')
const DEFAULT_OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/categorization')
const LOCATION_CATEGORY_SOURCE_PATH = path.join(
  REPO_ROOT,
  'apps/server/src/app/(payload)/admin/seed/data/LocationCategories/location.categories.list.md',
)

type CategorizationUnit = {
  menuGroups: MenuGroupsSeedPayload
  menus: MenusSeedPayload
  seats: SeatsSeedPayload
  store: StoreSeedPayload
  storeDirName: string
}

function normalizeText(value: unknown) {
  if (value == null) return null
  const text = String(value).trim()
  return text || null
}

function toCategoryCandidates(items: Array<{ slug: string; path: string; name: { en: string; ja: string; ko: string } }>) {
  return items.map((item) => ({
    full_path: item.path,
    label: item.name.ja || item.name.en || item.slug,
    slug: item.slug,
  })) satisfies CategoryCandidate[]
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const content = await readFile(filePath, 'utf-8')
    return JSON.parse(content) as T
  } catch {
    return fallback
  }
}

async function loadLocationCategoryCandidates() {
  const source = await readFile(LOCATION_CATEGORY_SOURCE_PATH, 'utf-8')
  const locationCategories = buildLocationCategories(source)
  return toCategoryCandidates(locationCategories)
}

async function resolveLatestRunRoot(rootDir: string): Promise<string> {
  try {
    const entries = await readdir(rootDir, { withFileTypes: true })
    const datedDirs = entries
      .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort()

    if (datedDirs.length === 0) {
      return rootDir
    }

    const latestDir = datedDirs[datedDirs.length - 1]
    return latestDir ? path.join(rootDir, latestDir) : rootDir
  } catch {
    return rootDir
  }
}

async function loadUnit(storeDirName: string, dataizationRoot: string): Promise<CategorizationUnit> {
  const dir = path.join(dataizationRoot, storeDirName)

  const [store, menus, menuGroups, seats] = await Promise.all([
    readJsonFile<StoreSeedPayload>(path.join(dir, 'store.payload.json'), { store_ref: {} }),
    readJsonFile<MenusSeedPayload>(path.join(dir, 'menus.payload.json'), { menus: [], store_ref: {} }),
    readJsonFile<MenuGroupsSeedPayload>(path.join(dir, 'menu_groups.payload.json'), {
      menu_groups: [],
      store_ref: {},
    }),
    readJsonFile<SeatsSeedPayload>(path.join(dir, 'seats.payload.json'), { seats: [], store_ref: {} }),
  ])

  return {
    menuGroups,
    menus,
    seats,
    store,
    storeDirName,
  }
}

function getStoreRef(unit: CategorizationUnit) {
  return unit.store.store_ref ?? unit.menus.store_ref ?? unit.seats.store_ref ?? unit.menuGroups.store_ref ?? {}
}

async function writeJson(filePath: string, payload: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
}

function formatTimestamp(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')

  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    '_',
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join('')
}

export async function runCategorizationPipeline(
  options: CategorizationRunOptions = {},
): Promise<CategorizationSummary> {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const model = ENV.CATEGORIZE_MODEL || (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL)
  const dataizationRoot = await resolveLatestRunRoot(DEFAULT_DATAIZATION_ROOT)
  const outputRoot = path.join(DEFAULT_OUTPUT_ROOT, formatTimestamp(new Date()))

  const entries = await readdir(dataizationRoot, { withFileTypes: true })
  const allStoreDirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
  const { start, end } = resolveRange({
    end: options.end,
    start: options.start,
  })

  const selectedStoreDirNames = (options.storeDirNames?.length ? options.storeDirNames : allStoreDirNames).slice(
    start,
    end,
  )

  const aiClient = createLLMClient(provider)
  const service = new CategorizationService(aiClient, model)
  const storeCandidates = toCategoryCandidates(store_category.store)
  const locationCandidates = await loadLocationCategoryCandidates()
  const menuCandidates = [
    ...toCategoryCandidates(food_category.food),
    ...toCategoryCandidates(drink_category.drink),
  ]
  const seatCandidates = toCategoryCandidates(seat_category.seat)
  const batchSize = Math.max(1, options.batchSize ?? ENV.BATCH_SIZE)
  const batches = chunkArray(selectedStoreDirNames, batchSize)

  let failed = 0
  let processed = 0
  let skipped = 0

  for (const [batchIndex, batch] of batches.entries()) {
    console.log('[categorization] batch started', {
      batch: batchIndex + 1,
      batchSize,
      stores: batch.length,
      totalBatches: batches.length,
    })

    const before = { failed, processed, skipped }

    await Promise.all(
      batch.map(async (storeDirName, batchOffset) => {
        const current = batchIndex * batchSize + batchOffset + 1

        console.log('[categorization] store started', {
          current,
          store: storeDirName,
          total: selectedStoreDirNames.length,
        })

        try {
          const unit = await loadUnit(storeDirName, dataizationRoot)
          const storeRef = getStoreRef(unit)
          const outDir = path.join(outputRoot, storeDirName)

          const seatOutput: SeatCategorizationOutput = {
            seat_categories: service.categorizeSeats(unit.seats.seats ?? []),
            store_ref: storeRef,
          }
          await writeJson(path.join(outDir, 'seat_categories.json'), seatOutput)

          if (options.dryRun) {
            skipped += 1
            console.log('[categorization] store dry-run snapshot written', {
              store: storeDirName,
            })
            return
          }

          const [storeResult, storeLocationResult, menuResults] = await Promise.all([
            service.categorizeStore({
              categories: storeCandidates,
              menuGroups: unit.menuGroups.menu_groups ?? [],
              menus: unit.menus.menus ?? [],
              store: unit.store,
            }),
            service.categorizeStoreLocations({
              categories: locationCandidates,
              store: unit.store,
            }),
            service.categorizeMenus({
              categories: menuCandidates,
              menuGroups: unit.menuGroups.menu_groups ?? [],
              menus: unit.menus.menus ?? [],
              store: unit.store,
            }),
          ])

          const storeOutput: StoreCategorizationOutput = {
            categories: storeResult.categories,
            confidence: storeResult.confidence,
            model,
            reasoning_summary: storeResult.reasoning_summary,
            store_ref: storeRef,
          }

          const storeLocationOutput: StoreLocationCategorizationOutput = {
            categories: storeLocationResult.categories,
            confidence: storeLocationResult.confidence,
            model,
            reasoning_summary: storeLocationResult.reasoning_summary,
            store_ref: storeRef,
          }

          const menuOutput: MenuCategorizationOutput = {
            menu_categories: menuResults,
            model,
            store_ref: storeRef,
          }

          await Promise.all([
            writeJson(path.join(outDir, 'store_categories.ai.json'), storeOutput),
            writeJson(
              path.join(outDir, 'store_location_categories.ai.json'),
              storeLocationOutput,
            ),
            writeJson(path.join(outDir, 'menu_categories.ai.json'), menuOutput),
            writeJson(
              path.join(outDir, 'categorization.meta.json'),
              {
                generated_at: new Date().toISOString(),
                location_candidate_count: locationCandidates.length,
                menu_candidate_count: menuCandidates.length,
                provider,
                seat_candidate_count: seatCandidates.length,
                store_candidate_count: storeCandidates.length,
              },
            ),
          ])

          processed += 1
          console.log('[categorization] store completed', {
            locationCategories: storeLocationOutput.categories.length,
            menuCategories: menuResults.length,
            seatCategories: seatOutput.seat_categories.length,
            store: storeDirName,
            storeCategories: storeOutput.categories.length,
          })
        } catch (error) {
          failed += 1
          console.error('[categorization] store failed', {
            error: error instanceof Error ? error.message : String(error),
            store: storeDirName,
          })
        }
      }),
    )

    console.log('[categorization] batch completed', {
      batch: batchIndex + 1,
      failed: failed - before.failed,
      processed: processed - before.processed,
      skipped: skipped - before.skipped,
      totalBatches: batches.length,
    })
  }

  return {
    dryRun: options.dryRun === true,
    failed,
    outputRoot,
    processed,
    skipped,
    stores: selectedStoreDirNames.length,
  }
}
