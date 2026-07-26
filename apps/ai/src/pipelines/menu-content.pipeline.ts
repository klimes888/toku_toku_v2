import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import pLimit from 'p-limit'

import { createLLMClient } from '../clients/create-llm-client'
import { resolveMenuContentRange } from '../config/ai.config'
import ENV from '../config/env'
import { MenuContentService } from '../services/menu-content.service'
import { isPriceOnlyText } from '../services/preprocess.service'
import type {
  MenuContentMeta,
  MenuContentRunOptions,
  MenuContentSummary,
  StoreRef,
  MenuContentMenuCategoryItem,
  MenuContentUnifiedBatchGroupInput,
  MenuContentUnifiedBatchMenuInput,
  MenuGroupOutputItem,
  MenuGroupsOutput,
  MenuGroupsPayload,
  MenuOutputItem,
  MenusOutput,
  MenusPayload,
} from '../types/menu-content.types'
import { chunkArray } from '../utils/batch'
import {
  buildNonIzakayaStoreDirNameSet,
  filterNonIzakayaStoreSkipReport,
  loadLatestNonIzakayaStoreSkipReport,
} from '../utils/store-eligibility'
import {
  resolveBundleInputDataRoot,
  resolveBundledOutputDatasetRoot,
} from '../utils/bundle-paths'
import { drink_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/drink_categories'
import { food_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/food_categories'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const REPO_ROOT = path.resolve(AI_ROOT, '../..')
const DEFAULT_DATAIZATION_ROOT = path.join(
  REPO_ROOT,
  'crawler/outputs/dataization',
)
const DEFAULT_OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/categorization')
const DEFAULT_FAILURE_ROOT = path.join(AI_ROOT, 'outputs/categorization')

type MenuContentUnit = {
  menuGroups: MenuGroupsPayload
  menus: MenusPayload
  storeDirName: string
}

type DryRunMenuGroupInput = [string, string, string]

type DryRunMenuInput = [
  string,
  string,
  string,
  string,
  'f' | 'p' | 'd' | 'i',
  0 | 1,
  0 | 1,
]

type DryRunRequestSnapshot =
  | {
      batches: Array<{
        items: DryRunMenuGroupInput[]
      }>
      phase: 'groups'
    }
  | {
      batches: Array<{
        items: DryRunMenuInput[]
      }>
      phase: 'menus'
    }

type BuildStats = {
  rewrittenFields: number
  skippedBlankFields: number
  translatedFields: number
  llmRequests: number
}

type MenuContentChunkFailure = {
  depth: number
  groups: number
  phase: 'groups' | 'menus'
  menus: number
  reason: string
  parseError?: string | null
  errorPath?: string | null
  rawResponsePath?: string | null
  size: number
  targets: string[]
}

type RequestGate = {
  run<T>(task: () => Promise<T>): Promise<T>
}

type UnifiedMenuContentResult = {
  failures: MenuContentChunkFailure[]
  menu_categories: MenuContentMenuCategoryItem[]
  menu_groups: MenuGroupOutputItem[]
  menus: MenuOutputItem[]
  rawResponses: string[]
  stats: BuildStats
  validJson: boolean
}

function asText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function toCategoryCandidates(
  items: Array<{
    name: { en: string; ja: string; ko: string }
    path: string
    slug: string
  }>,
) {
  return items.map((item) => ({
    full_path: item.path,
    label: item.name.ja || item.name.en || item.slug,
    slug: item.slug,
  }))
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const content = await readFile(filePath, 'utf-8')
    return JSON.parse(content) as T
  } catch {
    return fallback
  }
}

async function resolveLatestRunRoot(rootDir: string): Promise<string> {
  try {
    const entries = await readdir(rootDir, { withFileTypes: true })
    const datedDirs = entries
      .filter(
        (entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name),
      )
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

function delay(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })
}

function isRateLimitError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return /rate_limit_exceeded|rate limit|429/i.test(message)
}

function serializeError(error: unknown) {
  if (error instanceof Error) {
    const cause = (error as Error & { cause?: unknown }).cause
    return {
      cause:
        cause instanceof Error
          ? `${cause.name}: ${cause.message}`
          : cause != null
            ? String(cause)
            : null,
      message: error.message,
      name: error.name,
      stack: error.stack ?? null,
    }
  }

  return {
    cause: null,
    message: String(error),
    name: 'UnknownError',
    stack: null,
  }
}

function createRequestGate(args: {
  enabled: boolean
  spacingMs: number
}): RequestGate {
  let requestChain: Promise<void> = Promise.resolve()
  let hasStartedRequest = false

  return {
    run<T>(task: () => Promise<T>): Promise<T> {
      if (!args.enabled || args.spacingMs <= 0) {
        return task()
      }

      const run = requestChain.then(async () => {
        if (hasStartedRequest) {
          await delay(args.spacingMs)
        }
        hasStartedRequest = true
        return task()
      })
      requestChain = run.then(
        () => undefined,
        () => undefined,
      )
      return run
    },
  }
}

async function loadUnit(args: {
  dataizationRoot: string
  storeDirName: string
}): Promise<MenuContentUnit> {
  const { dataizationRoot, storeDirName } = args
  const dataizationDir = path.join(dataizationRoot, storeDirName)

  const [menuGroups, menus] = await Promise.all([
    readJsonFile<MenuGroupsPayload>(
      path.join(dataizationDir, 'menu_groups.payload.json'),
      {
        menu_groups: [],
        store_ref: {},
      },
    ),
    readJsonFile<MenusPayload>(
      path.join(dataizationDir, 'menus.payload.json'),
      {
        menus: [],
        store_ref: {},
      },
    ),
  ])

  return {
    menuGroups,
    menus,
    storeDirName,
  }
}

function getStoreRef(unit: MenuContentUnit): StoreRef {
  return unit.menus.store_ref ?? unit.menuGroups.store_ref ?? {}
}

function buildDryRunGroupInputs(
  groups: MenuGroupsPayload['menu_groups'],
): DryRunMenuGroupInput[] {
  return groups
    .map((group): DryRunMenuGroupInput => [
      asText(group.key),
      asText(group.name?.ja),
      asText(group.description?.ja),
    ])
    .filter((group) => group[0] && (group[1] || group[2]))
}

function buildDryRunMenuInputs(menus: MenusPayload['menus']): DryRunMenuInput[] {
  return menus
    .map((menu): DryRunMenuInput => [
      asText(menu.key),
      asText(menu.title?.ja),
      asText(menu.description?.ja),
      asText(menu.price_text),
      menu.type === 'party'
        ? 'p'
        : menu.type === 'drink'
          ? 'd'
          : menu.type === 'info'
            ? 'i'
            : 'f',
      menu.is_signature ? 1 : 0,
      isPriceOnlyText(asText(menu.title?.ja)) ? 1 : 0,
    ])
    .filter((menu) => menu[0] && (menu[1] || menu[2] || menu[3]))
}

function buildDryRunRequestSnapshots(args: {
  requestBatchSize: number
  unit: MenuContentUnit
}): DryRunRequestSnapshot[] {
  const groupInputs = buildDryRunGroupInputs(args.unit.menuGroups.menu_groups)
  const menuInputs = buildDryRunMenuInputs(args.unit.menus.menus)
  const snapshots: DryRunRequestSnapshot[] = []

  if (groupInputs.length > 0) {
    snapshots.push({
      batches: chunkArray(groupInputs, Math.max(1, args.requestBatchSize)).map(
        (items) => ({ items }),
      ),
      phase: 'groups',
    })
  }

  if (menuInputs.length > 0) {
    snapshots.push({
      batches: chunkArray(menuInputs, Math.max(1, args.requestBatchSize)).map(
        (items) => ({ items }),
      ),
      phase: 'menus',
    })
  }

  return snapshots
}

async function writeJson(filePath: string, payload: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
}

async function writeText(filePath: string, content: string) {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, content, 'utf-8')
}

function buildMeta(args: {
  rawResponses: string[]
  rewriteModel: string
  stats: BuildStats
  translationModel: string
  validJson: boolean
}): MenuContentMeta {
  return {
    generated_at: new Date().toISOString(),
    raw_response: args.rawResponses.find((value) => Boolean(value)) ?? null,
    raw_responses: args.rawResponses.length ? args.rawResponses : null,
    llm_requests: args.stats.llmRequests,
    rewritten_fields: args.stats.rewrittenFields,
    rewrite_model: args.rewriteModel,
    skipped_blank_fields: args.stats.skippedBlankFields,
    sources: ['menu_groups.payload.json', 'menus.payload.json'],
    valid_json: args.validJson,
    translated_fields: args.stats.translatedFields,
    translation_model: args.translationModel,
  }
}

function addStats(left: BuildStats, right: BuildStats): BuildStats {
  return {
    rewrittenFields: left.rewrittenFields + right.rewrittenFields,
    skippedBlankFields: left.skippedBlankFields + right.skippedBlankFields,
    translatedFields: left.translatedFields + right.translatedFields,
    llmRequests: left.llmRequests + right.llmRequests,
  }
}

function emptyUnifiedResult(): UnifiedMenuContentResult {
  return {
    failures: [],
    menu_categories: [],
    menu_groups: [],
    menus: [],
    rawResponses: [],
    stats: {
      rewrittenFields: 0,
      skippedBlankFields: 0,
      translatedFields: 0,
      llmRequests: 0,
    },
    validJson: true,
  }
}

function mergeUnifiedResults(
  results: UnifiedMenuContentResult[],
): UnifiedMenuContentResult {
  const merged = emptyUnifiedResult()

  for (const result of results) {
    merged.failures.push(...result.failures)
    merged.menu_categories.push(...result.menu_categories)
    merged.menu_groups.push(...result.menu_groups)
    merged.menus.push(...result.menus)
    merged.rawResponses.push(...result.rawResponses)
    merged.stats = addStats(merged.stats, result.stats)
    merged.validJson = merged.validJson && result.validJson
  }

  return merged
}

async function buildUnifiedMenuContentOutput(args: {
  concurrency: number
  foodCategories: Array<{ full_path?: string; label: string; slug: string }>
  failureRoot: string
  groups: MenuContentUnifiedBatchGroupInput[]
  menus: MenuContentUnifiedBatchMenuInput[]
  requestBatchSize: number
  service: MenuContentService
  requestGate: RequestGate
  storeDirName: string
  drinkCategories: Array<{ full_path?: string; label: string; slug: string }>
}): Promise<UnifiedMenuContentResult> {
  const limit = pLimit(Math.max(1, args.concurrency))
  const groupQueue = args.groups.filter(
    (item) => item.name_ja || item.description_ja,
  )
  const menuQueue = args.menus.filter(
    (item) => item.title_ja || item.description_ja || item.price_text,
  )
  const groupChunks = chunkArray(groupQueue, Math.max(1, args.requestBatchSize))
  const menuChunks = chunkArray(menuQueue, Math.max(1, args.requestBatchSize))

  async function saveInvalidResponse(args2: {
    chunk:
      | MenuContentUnifiedBatchGroupInput[]
      | MenuContentUnifiedBatchMenuInput[]
    depth: number
    phase: 'groups' | 'menus'
    response: string
  }): Promise<string> {
    const failureDir = path.join(
      args.failureRoot,
      args.storeDirName,
      'menu-content',
      'raw',
    )
    const fileName = `${args2.phase}-depth-${args2.depth}-size-${args2.chunk.length}-${Date.now()}.txt`
    const filePath = path.join(failureDir, fileName)
    await writeText(filePath, args2.response)
    return filePath
  }

  async function saveChunkError(args2: {
    chunk:
      | MenuContentUnifiedBatchGroupInput[]
      | MenuContentUnifiedBatchMenuInput[]
    depth: number
    error: unknown
    phase: 'groups' | 'menus'
  }): Promise<string> {
    const failureDir = path.join(
      args.failureRoot,
      args.storeDirName,
      'menu-content',
      'raw',
    )
    const fileName = `${args2.phase}-depth-${args2.depth}-size-${args2.chunk.length}-${Date.now()}.error.json`
    const filePath = path.join(failureDir, fileName)
    const serialized = serializeError(args2.error)
    await writeJson(filePath, {
      chunk_size: args2.chunk.length,
      depth: args2.depth,
      error: serialized.message,
      error_cause: serialized.cause,
      error_name: serialized.name,
      error_stack: serialized.stack,
      phase: args2.phase,
      store: args.storeDirName,
      targets:
        args2.phase === 'groups'
          ? ['menu_groups']
          : ['menus', 'menu_categories'],
    })
    return filePath
  }

  const processChunk = async (
    phase: 'groups' | 'menus',
    chunk: MenuContentUnifiedBatchGroupInput[] | MenuContentUnifiedBatchMenuInput[],
    depth: number,
  ): Promise<UnifiedMenuContentResult> => {
    if (chunk.length === 0) {
      return emptyUnifiedResult()
    }

    const chunkStartedAt = Date.now()
    console.log('[menu-content] chunk started', {
      depth,
      groups: phase === 'groups' ? chunk.length : 0,
      menus: phase === 'menus' ? chunk.length : 0,
      phase,
      size: chunk.length,
      totalChunks: phase === 'groups' ? groupChunks.length : menuChunks.length,
    })

    try {
      const result =
        phase === 'groups'
          ? await args.requestGate.run(() =>
              args.service.rewriteTranslateMenuGroupsBatch({
                groups: chunk as MenuContentUnifiedBatchGroupInput[],
              }),
            )
          : await args.requestGate.run(() =>
              args.service.rewriteTranslateCategorizeMenuItemsBatch({
                drinkCategories: args.drinkCategories,
                foodCategories: args.foodCategories,
                menus: chunk as MenuContentUnifiedBatchMenuInput[],
              }),
            )

      const chunkStats: BuildStats =
        phase === 'groups'
          ? {
              rewrittenFields: (() => {
                const groupChunk = chunk as MenuContentUnifiedBatchGroupInput[]
                return (
                  groupChunk.filter((group) => group.name_ja).length +
                  groupChunk.filter((group) => group.description_ja).length
                )
              })(),
              skippedBlankFields: (() => {
                const groupChunk = chunk as MenuContentUnifiedBatchGroupInput[]
                return (
                  groupChunk.length * 2 -
                  groupChunk.filter((group) => group.name_ja).length -
                  groupChunk.filter((group) => group.description_ja).length
                )
              })(),
              translatedFields: (() => {
                const groupChunk = chunk as MenuContentUnifiedBatchGroupInput[]
                return (
                  groupChunk.filter((group) => group.name_ja).length +
                  groupChunk.filter((group) => group.description_ja).length
                )
              })(),
              llmRequests: 0,
            }
          : {
              rewrittenFields: (() => {
                const menuChunk = chunk as MenuContentUnifiedBatchMenuInput[]
                return (
                  menuChunk.filter((menu) => menu.title_ja).length +
                  menuChunk.filter((menu) => menu.description_ja).length
                )
              })(),
              skippedBlankFields: (() => {
                const menuChunk = chunk as MenuContentUnifiedBatchMenuInput[]
                return (
                  menuChunk.length * 2 -
                  menuChunk.filter((menu) => menu.title_ja).length -
                  menuChunk.filter((menu) => menu.description_ja).length
                )
              })(),
              translatedFields: (() => {
                const menuChunk = chunk as MenuContentUnifiedBatchMenuInput[]
                return (
                  menuChunk.filter((menu) => menu.title_ja).length +
                  menuChunk.filter((menu) => menu.description_ja).length
                )
              })(),
              llmRequests: 0,
            }

      if (!result.valid_json) {
        const rawResponsePath = result.raw_response
          ? await saveInvalidResponse({
              chunk,
              depth,
              phase,
              response: result.raw_response,
            })
          : null
        const failure: MenuContentChunkFailure = {
          depth,
          errorPath: null,
          groups: phase === 'groups' ? chunk.length : 0,
          menus: phase === 'menus' ? chunk.length : 0,
          phase,
          reason: 'invalid_json',
          parseError: result.parse_error ?? 'unknown_invalid_json',
          rawResponsePath,
          size: chunk.length,
          targets:
            phase === 'groups'
              ? ['menu_groups']
              : ['menus', 'menu_categories'],
        }
        console.error('[menu-content] chunk invalid json', {
          durationMs: Date.now() - chunkStartedAt,
          ...failure,
          store: args.storeDirName,
        })

        return {
          ...result,
          failures: [failure],
          rawResponses: result.raw_response ? [result.raw_response] : [],
          stats: chunkStats,
          validJson: false,
        }
      }

      console.log('[menu-content] chunk completed', {
        durationMs: Date.now() - chunkStartedAt,
        depth,
        groups: phase === 'groups' ? chunk.length : 0,
        menus: phase === 'menus' ? chunk.length : 0,
        menuCategories: result.menu_categories.length,
        phase,
        size: chunk.length,
        validJson: true,
      })

      return {
        ...result,
        failures: [],
        rawResponses: [],
        stats: chunkStats,
        validJson: true,
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      const errorPath = await saveChunkError({
        chunk,
        depth,
        error,
        phase,
      })
      const failure: MenuContentChunkFailure = {
        depth,
        errorPath,
        groups: phase === 'groups' ? chunk.length : 0,
        menus: phase === 'menus' ? chunk.length : 0,
        phase,
        reason: isRateLimitError(error) ? `rate_limit: ${reason}` : reason,
        parseError: null,
        rawResponsePath: null,
        size: chunk.length,
        targets:
          phase === 'groups'
            ? ['menu_groups']
            : ['menus', 'menu_categories'],
      }
      console.error('[menu-content] chunk failed', {
        durationMs: Date.now() - chunkStartedAt,
        ...failure,
        store: args.storeDirName,
      })
      return {
        ...emptyUnifiedResult(),
        failures: [failure],
        stats: {
          rewrittenFields: 0,
          skippedBlankFields: 0,
          translatedFields: 0,
          llmRequests: 0,
        },
        validJson: false,
      }
    }
  }

  const groupOutputs = await Promise.all(
    groupChunks.map((chunk) => limit(() => processChunk('groups', chunk, 0))),
  )
  const menuOutputs = await Promise.all(
    menuChunks.map((chunk) => limit(() => processChunk('menus', chunk, 0))),
  )

  return mergeUnifiedResults([...groupOutputs, ...menuOutputs])
}

export async function runMenuContentPipeline(
  options: MenuContentRunOptions = {},
): Promise<MenuContentSummary> {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const rewriteModel =
    ENV.MENU_CONTENT_REWRITE_MODEL ||
    (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL)
  const translationModel =
    ENV.MENU_CONTENT_TRANSLATE_MODEL ||
    (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL)

  const runTimestamp = formatTimestamp(new Date())
  const bundledInputDataRoot = await resolveBundleInputDataRoot(
    REPO_ROOT,
    options.bundleKey,
  )
  const dataizationRoot =
    bundledInputDataRoot ??
    (await resolveLatestRunRoot(DEFAULT_DATAIZATION_ROOT))
  const outputDatasetRoot = resolveBundledOutputDatasetRoot(
    AI_ROOT,
    'categorization',
    options.bundleKey,
  )
  const outputRoot = path.join(outputDatasetRoot, runTimestamp)
  const failureRoot = path.join(outputDatasetRoot, runTimestamp)
  const entries = await readdir(dataizationRoot, { withFileTypes: true })
  const allStoreDirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  const { start, end } = resolveMenuContentRange({
    end: options.end,
    start: options.start,
  })

  const selectedStoreDirNames = (
    options.storeDirNames?.length ? options.storeDirNames : allStoreDirNames
  ).slice(start - 1, end)
  const storeContentsDatasetRoot = resolveBundledOutputDatasetRoot(
    AI_ROOT,
    'store_contents',
    options.bundleKey,
  )
  const nonIzakayaReport = await loadLatestNonIzakayaStoreSkipReport({
    rootDir: storeContentsDatasetRoot,
  })
  const filteredNonIzakayaReport = filterNonIzakayaStoreSkipReport(
    nonIzakayaReport,
    selectedStoreDirNames,
  )
  const nonIzakayaStoreDirNameSet = buildNonIzakayaStoreDirNameSet(
    filteredNonIzakayaReport,
  )
  const eligibleStoreDirNames = selectedStoreDirNames.filter(
    (storeDirName) => !nonIzakayaStoreDirNameSet.has(storeDirName),
  )
  const nonIzakayaReportPath = path.join(outputRoot, 'non_izakaya_report.json')

  const client = createLLMClient(provider)
  const concurrency = Math.max(1, options.concurrency ?? 6)
  const batchSize = Math.max(1, options.batchSize ?? ENV.BATCH_SIZE)
  const requestBatchSize = Math.max(
    1,
    options.requestBatchSize ?? ENV.MENU_CONTENT_REQUEST_BATCH_SIZE,
  )
  const requestSpacingMs = Math.max(0, ENV.MENU_CONTENT_REQUEST_SPACING_MS)
  const requestGate = createRequestGate({
    enabled: provider === 'openai',
    spacingMs: requestSpacingMs,
  })
  const batches = chunkArray(eligibleStoreDirNames, batchSize)
  const foodCandidates = toCategoryCandidates(food_category.food)
  const drinkCandidates = toCategoryCandidates(drink_category.drink)
  let failed = 0
  let llmRequests = 0
  let processed = 0
  let skipped = 0
  const skippedNonIzakaya = filteredNonIzakayaReport.skippedStores.length

  await writeJson(nonIzakayaReportPath, {
    eligible_store_count: eligibleStoreDirNames.length,
    eligibility_source_root: filteredNonIzakayaReport.sourceRoot,
    generated_at: new Date().toISOString(),
    selected_store_count: selectedStoreDirNames.length,
    skipped_store_count: skippedNonIzakaya,
    skipped_stores: filteredNonIzakayaReport.skippedStores,
  })

  console.log('[menu-content] non-izakaya filter applied', {
    eligibleStores: eligibleStoreDirNames.length,
    eligibilitySourceRoot: filteredNonIzakayaReport.sourceRoot,
    selectedStoresBeforeFilter: selectedStoreDirNames.length,
    skippedNonIzakaya,
  })
  console.log('[menu-content] non-izakaya report written', {
    reportPath: nonIzakayaReportPath,
    skippedNonIzakaya,
  })

  for (const [batchIndex, batch] of batches.entries()) {
    console.log('[menu-content] batch started', {
      batch: batchIndex + 1,
      batchSize,
      stores: batch.length,
      totalBatches: batches.length,
    })

    const before = { failed, llmRequests, processed, skipped }
    const batchStartedAt = Date.now()

    await Promise.all(
      batch.map(async (storeDirName, batchOffset) => {
        const current = batchIndex * batchSize + batchOffset + 1
        let storeService: MenuContentService | null = null
        const storeFailureBase = path.join(failureRoot, storeDirName, 'menu-content')
        const storeStartedAt = Date.now()

        console.log('[menu-content] store started', {
          current,
          store: storeDirName,
          total: eligibleStoreDirNames.length,
        })

        try {
          const unit = await loadUnit({
            dataizationRoot,
            storeDirName,
          })
          if (options.dryRun) {
            skipped += 1
            const requestSnapshots = buildDryRunRequestSnapshots({
              requestBatchSize,
              unit,
            })
            if (requestSnapshots.length === 0) {
              console.log('[menu-content] store dry-run skipped', {
                store: storeDirName,
                requests: 0,
              })
              return
            }

            const inputSnapshot = {
              requests: requestSnapshots,
              store_ref: getStoreRef(unit),
            }
            await writeJson(
              path.join(outputRoot, storeDirName, 'menu-content.input.json'),
              inputSnapshot,
            )
            console.log('[menu-content] store dry-run snapshot written', {
              store: storeDirName,
              requests: requestSnapshots.length,
            })
            return
          }

          storeService = new MenuContentService(
            client,
            rewriteModel,
            translationModel,
          )
          const menuSourceByKey = new Map(
            unit.menus.menus.map((menu) => [menu.key, menu]),
          )
          const unifiedResult = await buildUnifiedMenuContentOutput({
            concurrency,
            drinkCategories: drinkCandidates,
            failureRoot,
            groups: unit.menuGroups.menu_groups.map((group) => ({
              description_ja: asText(group.description?.ja),
              kind: 'group' as const,
              key: group.key,
              name_ja: asText(group.name?.ja),
              order: group.order ?? null,
            })),
            menus: unit.menus.menus.map((menu) => {
              return {
                description_ja: asText(menu.description?.ja),
                group_key: menu.group_key ?? null,
                is_signature: Boolean(menu.is_signature),
                kind: 'menu' as const,
                key: menu.key,
                order: menu.order ?? 0,
                price_text: asText(menu.price_text),
                title_is_price_only: isPriceOnlyText(asText(menu.title?.ja)),
                title_ja: asText(menu.title?.ja),
                type: menu.type,
              }
            }),
            requestBatchSize,
            service: storeService,
            requestGate,
            storeDirName,
            foodCategories: foodCandidates,
          })

          const storeLlmRequests = storeService.getLlmRequestCount()
          unifiedResult.stats.llmRequests = storeLlmRequests
          llmRequests += storeLlmRequests
          const storeRef = getStoreRef(unit)
          const meta = buildMeta({
            rawResponses: unifiedResult.rawResponses,
            rewriteModel,
            stats: unifiedResult.stats,
            translationModel,
            validJson: unifiedResult.validJson,
          })

          const enrichedMenus = unifiedResult.menus.map((menu) => {
            const sourceMenu = menuSourceByKey.get(menu.key)
            return {
              ...menu,
              currency: menu.currency ?? sourceMenu?.currency ?? 'JPY',
              price_note: menu.price_note ?? sourceMenu?.price_note ?? null,
              thumbnail_url:
                menu.thumbnail_url ?? sourceMenu?.thumbnail_url ?? null,
            }
          })

          const menusOutput: MenusOutput = {
            menus: enrichedMenus,
            meta,
            store_ref: storeRef,
          }

          const menuGroupsOutput: MenuGroupsOutput = {
            menu_groups: unifiedResult.menu_groups,
            meta,
            store_ref: storeRef,
          }

          const menuCategoriesOutput = {
            menu_categories: unifiedResult.menu_categories,
            meta,
            store_ref: storeRef,
          }

          const menuKeys = new Set(unifiedResult.menus.map((menu) => menu.key))
          const menuCategoryKeys = new Set(
            unifiedResult.menu_categories.map((item) => item.menu_key),
          )
          const missingMenuCategoryKeys = unifiedResult.menu_categories
            .map((item) => item.menu_key)
            .filter((key) => !menuKeys.has(key))
          const missingMenuKeysInCategories = unifiedResult.menus
            .map((menu) => menu.key)
            .filter((key) => !menuCategoryKeys.has(key))

          console.log('[menu-content] menu category key check', {
            menuCategoriesCount: unifiedResult.menu_categories.length,
            menuKeysCount: menuKeys.size,
            missingMenuCategoryKeys: missingMenuCategoryKeys.slice(0, 20),
            missingMenuKeysInCategories: missingMenuKeysInCategories.slice(0, 20),
            store: storeDirName,
          })

          await Promise.all([
            writeJson(
              path.join(outputRoot, storeDirName, 'menus.ai.json'),
              menusOutput,
            ),
            writeJson(
              path.join(outputRoot, storeDirName, 'menu_groups.ai.json'),
              menuGroupsOutput,
            ),
            writeJson(
              path.join(outputRoot, storeDirName, 'menu_categories.ai.json'),
              menuCategoriesOutput,
            ),
            writeJson(
              path.join(outputRoot, storeDirName, 'menus.meta.json'),
              meta,
            ),
          ])

          if (unifiedResult.failures.length > 0) {
            await writeJson(
              path.join(storeFailureBase, 'menu-content.failures.json'),
              {
                failures: unifiedResult.failures,
                generated_at: new Date().toISOString(),
                provider,
                raw_responses: unifiedResult.rawResponses.length
                  ? unifiedResult.rawResponses
                  : null,
                request_spacing_ms: requestSpacingMs,
                store: storeDirName,
              },
            )

            failed += 1
            console.error('[menu-content] store failed', {
              durationMs: Date.now() - storeStartedAt,
              failures: unifiedResult.failures.length,
              llmRequests: storeLlmRequests,
              menuCategories: unifiedResult.menu_categories.length,
              store: storeDirName,
              targets: [
                ...new Set(
                  unifiedResult.failures.flatMap((failure) => failure.targets),
                ),
              ],
            })
            return
          }

          processed += 1
          console.log('[menu-content] store completed', {
            durationMs: Date.now() - storeStartedAt,
            llmRequests: storeLlmRequests,
            menuCategories: unifiedResult.menu_categories.length,
            rewrittenFields: unifiedResult.stats.rewrittenFields,
            skippedBlankFields: unifiedResult.stats.skippedBlankFields,
            store: storeDirName,
            translatedFields: unifiedResult.stats.translatedFields,
          })
        } catch (error) {
          if (storeService) {
            llmRequests += storeService.getLlmRequestCount()
          }
          failed += 1
          console.error('[menu-content] store failed', {
            durationMs: Date.now() - storeStartedAt,
            errorType: isRateLimitError(error) ? 'rate_limit' : 'openai_or_pipeline',
            error: error instanceof Error ? error.message : String(error),
            llmRequests: storeService?.getLlmRequestCount() ?? 0,
            menuCategories: 0,
            store: storeDirName,
          })
          await writeJson(path.join(storeFailureBase, 'menu-content.failures.json'), {
            error: error instanceof Error ? error.message : String(error),
            failures: null,
            generated_at: new Date().toISOString(),
            provider,
            request_spacing_ms: requestSpacingMs,
            store: storeDirName,
          })
        }
      }),
    )

    console.log('[menu-content] batch completed', {
      durationMs: Date.now() - batchStartedAt,
      batch: batchIndex + 1,
      failed: failed - before.failed,
      llmRequests: llmRequests - before.llmRequests,
      processed: processed - before.processed,
      skipped: skipped - before.skipped,
      totalBatches: batches.length,
    })
  }

  return {
    dryRun: options.dryRun === true,
    failed,
    failureRoot,
    llmRequests,
    outputRoot,
    processed,
    skipped: skipped + skippedNonIzakaya,
    stores: eligibleStoreDirNames.length,
  }
}
