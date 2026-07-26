import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createLLMClient } from '../clients/create-llm-client'
import { PayloadDataClient } from '../clients/db.client'
import ENV from '../config/env'
import { PopularityService } from '../services/popularity.service'
import type { PopularityInput, PopularityOutput, PopularityRunOptions, PopularitySummary, RankingSegmentRecord } from '../types/popularity.types'
import { chunkArray } from '../utils/batch'
import {
  resolveBundleInputDataRoot,
  resolveBundledOutputDatasetRoot,
} from '../utils/bundle-paths'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const REPO_ROOT = path.resolve(AI_ROOT, '../..')
const DATAIZATION_ROOT = path.join(REPO_ROOT, 'crawler/outputs/dataization')
const GOOGLE_EXTRACT_ROOT = path.join(REPO_ROOT, 'crawler/outputs/google_extract')
const OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/popularity')
const INPUT_DATA_ROOT = path.join(REPO_ROOT, 'apps/ai/inputs/input_data')

type StoreUnit = {
  storeDirName: string
  tabelogStoreId: string | null
  inputDir: string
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

async function resolveLatestDatedDirectory(rootDir: string): Promise<string | null> {
  try {
    const entries = await readdir(rootDir, { withFileTypes: true })
    const datedDirs = entries
      .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort()

    if (datedDirs.length === 0) return null
    return path.join(rootDir, datedDirs[datedDirs.length - 1] as string)
  } catch {
    return null
  }
}

async function createRunDir(outputRoot: string): Promise<string> {
  const timestamp = formatTimestamp(new Date())
  const runDir = path.join(outputRoot, timestamp)
  await mkdir(runDir, { recursive: true })
  return runDir
}

async function readJsonFile<T>(filePath: string, fallback?: T): Promise<T | undefined> {
  try {
    const content = await readFile(filePath, 'utf-8')
    return JSON.parse(content) as T
  } catch {
    return fallback
  }
}

async function writeJson(filePath: string, payload: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
}

async function selectStores(
  inputDataRoot: string,
  options: PopularityRunOptions,
): Promise<StoreUnit[]> {
  try {
    const entries = await readdir(inputDataRoot, { withFileTypes: true })
    let stores = entries
      .filter((entry) => entry.isDirectory() && /^\d{4}_/.test(entry.name))
      .map((entry) => entry.name)
      .sort()

    // storeDirNames 옵션으로 필터링
    if (options.storeDirNames && options.storeDirNames.length > 0) {
      stores = stores.filter((name) => options.storeDirNames!.includes(name))
    }

    // 범위 옵션으로 슬라이싱
    const start = options.start == null || options.start < 1 ? 1 : options.start
    const end = options.end == null || options.end < 1 ? stores.length : options.end
    stores = stores.slice(start - 1, end)

    // 각 store에서 tabelog_store_id 추출
    const storeUnits: StoreUnit[] = []
    for (const storeDirName of stores) {
      const manifestPath = path.join(inputDataRoot, storeDirName, 'manifest.json')
      const manifest = await readJsonFile<{ store?: { tabelog_store_id?: string | null } }>(manifestPath)

      const tabelogStoreId = manifest?.store?.tabelog_store_id ?? null
      storeUnits.push({
        storeDirName,
        tabelogStoreId,
        inputDir: path.join(inputDataRoot, storeDirName),
      })
    }

    return storeUnits
  } catch (error) {
    console.error('[popularity] error selecting stores:', error)
    return []
  }
}

async function loadStoreInput(storeInputDir: string): Promise<PopularityInput | null> {
  try {
    const storeName = path.basename(storeInputDir)
    const storePayload = await readJsonFile<Record<string, unknown>>(path.join(storeInputDir, 'store.payload.json'), {})
    const ratingsPayload = await readJsonFile<Record<string, unknown>>(path.join(storeInputDir, 'ratings.payload.json'), {})
    const menusPayload = await readJsonFile<Record<string, unknown>>(path.join(storeInputDir, 'menus.payload.json'), {})
    const menuGroupsPayload = await readJsonFile<Record<string, unknown>>(path.join(storeInputDir, 'menu_groups.payload.json'), {})
    const openingHoursPayload = await readJsonFile<Record<string, unknown>>(path.join(storeInputDir, 'store_opening_hours.payload.json'), {})
    const paymentsPayload = await readJsonFile<Record<string, unknown>>(path.join(storeInputDir, 'payments.payload.json'), {})
    const googleExtractPayload = await readJsonFile<Record<string, unknown>>(path.join(storeInputDir, 'google_extract.json'), {})

    const storeObj = storePayload ?? {}
    const ratingsObj = ratingsPayload ?? {}
    const menusObj = menusPayload ?? {}
    const menuGroupsObj = menuGroupsPayload ?? {}
    const openingHoursObj = openingHoursPayload ?? {}
    const paymentsObj = paymentsPayload ?? {}
    const googleObj = googleExtractPayload ?? {}

    const nameObj = storeObj.name as Record<string, string> | undefined
    const ratingsArray = ratingsObj.ratings as Array<{ type?: string; ratings?: number }> | undefined
    const normalizedRatings = ratingsArray?.map(r => ({
      type: r.type ?? '',
      ratings: r.ratings ?? 3.0,
    }))

    return {
      store_dir_name: storeName,
      tabelog_store_id: (storeObj.tabelog_store_id as string | null) ?? null,
      store: {
        name_ja: nameObj?.ja,
        genres: storeObj.genres as string[] | undefined,
        price_avg: storeObj.avg_price as number | undefined,
        total_rating: storeObj.total_rating as number | undefined,
        sns: storeObj.sns as Record<string, unknown> | undefined,
      },
      ratings: normalizedRatings,
      menus: menusObj.menus as Array<{ title?: Record<string, string>; price_amount?: number; is_signature?: boolean; type?: string }> | undefined,
      menu_groups: menuGroupsObj.menu_groups as Array<{ name?: Record<string, string> }> | undefined,
      store_opening_hours: openingHoursObj.store_opening_hours as Array<{ day_of_week: string; open_time?: string; close_time?: string; closed?: boolean }> | undefined,
      payments: paymentsObj.payments as Array<{ type?: string }> | undefined,
      google_extract: googleObj as Record<string, unknown> | undefined,
    }
  } catch (error) {
    console.error('[popularity] error loading store input:', error)
    return null
  }
}

async function processStore(
  store: StoreUnit,
  service: PopularityService,
  outputRoot: string,
  modelName: string,
  aiEnabled: boolean,
  dryRun: boolean,
  segments: RankingSegmentRecord[],
): Promise<{
  status: 'success' | 'failed' | 'skipped'
  error?: string
  score?: number
}> {
  try {
    const input = await loadStoreInput(store.inputDir)

    if (!input) {
      return { status: 'failed', error: 'Failed to load store input' }
    }

    const output = await service.calculatePopularity(input, modelName, aiEnabled, segments)

    if (!dryRun) {
      const storeOutputDir = path.join(outputRoot, store.storeDirName)
      await mkdir(storeOutputDir, { recursive: true })
      await writeJson(path.join(storeOutputDir, 'popularity.ai.json'), output)
    }

    return { status: 'success', score: output.segment_scores.global?.score }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { status: 'failed', error: message }
  }
}

export async function runPopularityPipeline(options: PopularityRunOptions = {}): Promise<PopularitySummary> {
  const startedAt = new Date().toISOString()
  const provider = options.provider ?? ENV.AI_PROVIDER
  const batchSize = options.batchSize ?? ENV.BATCH_SIZE
  const aiEnabled = options.aiEnabled ?? true
  const dryRun = options.dryRun === true

  const bundledInputDataRoot = await resolveBundleInputDataRoot(
    REPO_ROOT,
    options.bundleKey,
  )
  const inputDataRoot =
    bundledInputDataRoot ??
    (await resolveLatestDatedDirectory(INPUT_DATA_ROOT))
  if (!inputDataRoot) {
    throw new Error(`Missing input-data run under ${INPUT_DATA_ROOT}`)
  }

  const dataizationRoot = await resolveLatestDatedDirectory(DATAIZATION_ROOT)
  const googleExtractRoot = await resolveLatestDatedDirectory(GOOGLE_EXTRACT_ROOT)

  const outputDatasetRoot = resolveBundledOutputDatasetRoot(
    AI_ROOT,
    'popularity',
    options.bundleKey,
  )
  const outputRoot = dryRun ? null : await createRunDir(outputDatasetRoot)

  const stores = await selectStores(inputDataRoot, options)
  const llmClient = createLLMClient(provider)
  const service = new PopularityService(llmClient)
  const modelName = provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL

  // pipeline 시작 시 1회만 fetch — batch마다 호출하지 않음
  let segments: RankingSegmentRecord[] = []
  const dbClient = new PayloadDataClient()
  try {
    console.log('[popularity] fetching ranking segments from', ENV.PAYLOAD_API_URL)
    segments = await dbClient.fetchRankingSegments()
    console.log('[popularity] ranking segments loaded', {
      count: segments.length,
      names: segments.map((s) => s.name),
    })
  } catch (error) {
    console.warn('[popularity] failed to fetch ranking segments — segment_scores will be empty', {
      error: error instanceof Error ? error.message : String(error),
      payloadApiUrl: ENV.PAYLOAD_API_URL,
    })
  }

  console.log('[popularity] pipeline started', {
    inputDataRoot,
    dataizationRoot,
    googleExtractRoot,
    outputRoot: outputRoot || 'dry-run',
    selectedStores: stores.length,
    batchSize,
    aiEnabled,
    dryRun,
    provider,
    modelName,
    rankingSegmentsLoaded: segments.length,
  })

  let processed = 0
  let failed = 0
  let skipped = 0

  const batches = chunkArray(stores, batchSize)

  for (const batch of batches) {
    const results = await Promise.all(
      batch.map((store) =>
        processStore(store, service, outputRoot || '', modelName, aiEnabled, dryRun, segments).catch((error) => ({
          status: 'failed' as const,
          error: String(error),
        })),
      ),
    )

    for (let i = 0; i < results.length; i++) {
      const result = results[i]
      const storeUnit = batch[i]

      if (!result || !storeUnit) continue

      if (result.status === 'success') {
        processed++
        console.log('[popularity] processed store', {
          storeDirName: storeUnit.storeDirName,
          tabelogStoreId: storeUnit.tabelogStoreId,
          score: result.score,
        })
      } else if (result.status === 'failed') {
        failed++
        console.error('[popularity] failed store', {
          storeDirName: storeUnit.storeDirName,
          error: result.error,
        })
      } else {
        skipped++
      }
    }
  }

  // manifest 저장
  if (outputRoot) {
    const manifest = {
      generated_at: startedAt,
      summary: {
        processed,
        failed,
        skipped,
        total_stores: stores.length,
        dryRun,
        duration_seconds: Math.round((Date.now() - new Date(startedAt).getTime()) / 1000),
      },
      model_info: {
        ai_enabled: aiEnabled,
        model_name: modelName,
        provider,
      },
      source_data: {
        input_data_timestamp: path.basename(inputDataRoot),
        dataization_timestamp: dataizationRoot ? path.basename(dataizationRoot) : null,
        google_extract_timestamp: googleExtractRoot ? path.basename(googleExtractRoot) : null,
      },
    }
    await writeJson(path.join(outputRoot, 'manifest.json'), manifest)
  }

  console.log('[popularity] pipeline finished', {
    processed,
    failed,
    skipped,
    total: stores.length,
    dryRun,
  })

  return {
    dryRun,
    processed,
    failed,
    skipped,
    outputRoot: outputRoot || 'dry-run',
    dataizationRoot: dataizationRoot || '',
    googleExtractRoot: googleExtractRoot || null,
  }
}
