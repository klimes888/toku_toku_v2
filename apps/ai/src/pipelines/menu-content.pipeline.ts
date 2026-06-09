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
  MenuContentUnifiedBatchInput,
  MenuContentUnifiedBatchMenuInput,
  MenuGroupOutputItem,
  MenuGroupsOutput,
  MenuGroupsPayload,
  MenuOutputItem,
  MenusOutput,
  MenusPayload,
} from '../types/menu-content.types'
import { chunkArray } from '../utils/batch'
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

type BuildStats = {
  rewrittenFields: number
  skippedBlankFields: number
  translatedFields: number
  llmRequests: number
}

type MenuContentChunkFailure = {
  depth: number
  groups: number
  menus: number
  reason: string
  parseError?: string | null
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
  const queue: MenuContentUnifiedBatchInput[] = [...args.groups, ...args.menus]
  const chunks = chunkArray(queue, Math.max(1, args.requestBatchSize))

  async function saveInvalidResponse(args2: {
    chunk: MenuContentUnifiedBatchInput[]
    depth: number
    response: string
  }): Promise<string> {
    const failureDir = path.join(
      args.failureRoot,
      args.storeDirName,
      'menu-content',
      'raw',
    )
    const fileName = `chunk-depth-${args2.depth}-size-${args2.chunk.length}-${Date.now()}.txt`
    const filePath = path.join(failureDir, fileName)
    await writeText(filePath, args2.response)
    return filePath
  }

  function getFailureTargets(
    groupChunk: MenuContentUnifiedBatchGroupInput[],
    menuChunk: MenuContentUnifiedBatchMenuInput[],
  ) {
    const targets: string[] = []
    if (groupChunk.length > 0) targets.push('menu_groups')
    if (menuChunk.length > 0) {
      targets.push('menus')
      targets.push('menu_categories')
    }
    return targets
  }

  const processChunk = async (
    chunk: MenuContentUnifiedBatchInput[],
    depth: number,
  ): Promise<UnifiedMenuContentResult> => {
    const groupChunk = chunk.filter(
      (item): item is MenuContentUnifiedBatchGroupInput =>
        item.kind === 'group',
    )
    const menuChunk = chunk.filter(
      (item): item is MenuContentUnifiedBatchMenuInput => item.kind === 'menu',
    )

    if (groupChunk.length === 0 && menuChunk.length === 0) {
      return emptyUnifiedResult()
    }

    console.log('[menu-content] chunk started', {
      depth,
      groups: groupChunk.length,
      menus: menuChunk.length,
      size: chunk.length,
      totalChunks: chunks.length,
    })

    try {
      const result = await args.requestGate.run(() =>
        args.service.rewriteTranslateCategorizeMenuContentBatch({
          drinkCategories: args.drinkCategories,
          groups: groupChunk,
          menus: menuChunk,
          foodCategories: args.foodCategories,
        }),
      )

      const chunkStats: BuildStats = {
        rewrittenFields:
          groupChunk.filter((group) => group.name_ja).length +
          groupChunk.filter((group) => group.description_ja).length +
          menuChunk.filter((menu) => menu.title_ja).length +
          menuChunk.filter((menu) => menu.description_ja).length,
        skippedBlankFields:
          groupChunk.length * 2 -
          groupChunk.filter((group) => group.name_ja).length -
          groupChunk.filter((group) => group.description_ja).length +
          menuChunk.length * 2 -
          menuChunk.filter((menu) => menu.title_ja).length -
          menuChunk.filter((menu) => menu.description_ja).length,
        translatedFields:
          groupChunk.filter((group) => group.name_ja).length +
          groupChunk.filter((group) => group.description_ja).length +
          menuChunk.filter((menu) => menu.title_ja).length +
          menuChunk.filter((menu) => menu.description_ja).length,
        llmRequests: 0,
      }

      if (!result.valid_json) {
        const rawResponsePath = result.raw_response
          ? await saveInvalidResponse({
              chunk,
              depth,
              response: result.raw_response,
            })
          : null
        const failure: MenuContentChunkFailure = {
          depth,
          groups: groupChunk.length,
          menus: menuChunk.length,
          reason: 'invalid_json',
          parseError: result.parse_error ?? 'unknown_invalid_json',
          rawResponsePath,
          size: chunk.length,
          targets: getFailureTargets(groupChunk, menuChunk),
        }
        console.error('[menu-content] chunk invalid json', {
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
        depth,
        groups: groupChunk.length,
        menus: menuChunk.length,
        menuCategories: result.menu_categories.length,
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
        const failure: MenuContentChunkFailure = {
          depth,
          groups: groupChunk.length,
          menus: menuChunk.length,
          reason: isRateLimitError(error) ? `rate_limit: ${reason}` : reason,
          parseError: null,
          rawResponsePath: null,
          size: chunk.length,
          targets: getFailureTargets(groupChunk, menuChunk),
        }
      console.error('[menu-content] chunk failed', {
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

  const outputs = await Promise.all(
    chunks.map((chunk) => limit(() => processChunk(chunk, 0))),
  )

  return mergeUnifiedResults(outputs)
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
  const dataizationRoot = await resolveLatestRunRoot(DEFAULT_DATAIZATION_ROOT)
  const outputRoot = path.join(DEFAULT_OUTPUT_ROOT, runTimestamp)
  const failureRoot = path.join(DEFAULT_FAILURE_ROOT, runTimestamp)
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
  ).slice(start, end)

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
  const batches = chunkArray(selectedStoreDirNames, batchSize)
  const foodCandidates = toCategoryCandidates(food_category.food)
  const drinkCandidates = toCategoryCandidates(drink_category.drink)
  let failed = 0
  let llmRequests = 0
  let processed = 0
  let skipped = 0

  for (const [batchIndex, batch] of batches.entries()) {
    console.log('[menu-content] batch started', {
      batch: batchIndex + 1,
      batchSize,
      stores: batch.length,
      totalBatches: batches.length,
    })

    const before = { failed, llmRequests, processed, skipped }

    await Promise.all(
      batch.map(async (storeDirName, batchOffset) => {
        const current = batchIndex * batchSize + batchOffset + 1
        let storeService: MenuContentService | null = null
        const storeFailureBase = path.join(failureRoot, storeDirName, 'menu-content')

        console.log('[menu-content] store started', {
          current,
          store: storeDirName,
          total: selectedStoreDirNames.length,
        })

        try {
          const unit = await loadUnit({
            dataizationRoot,
            storeDirName,
          })
          const groupNameByKey = new Map(
            unit.menuGroups.menu_groups.map((group) => [
              group.key,
              asText(group.name?.ja),
            ]),
          )

          if (options.dryRun) {
            skipped += 1
            const inputSnapshot = {
              menu_groups: unit.menuGroups.menu_groups,
              menus: unit.menus.menus,
              store_ref: getStoreRef(unit),
            }
            await writeJson(
              path.join(outputRoot, storeDirName, 'menus.input.json'),
              inputSnapshot,
            )
            console.log('[menu-content] store dry-run snapshot written', {
              store: storeDirName,
            })
            return
          }

          storeService = new MenuContentService(
            client,
            rewriteModel,
            translationModel,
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
              slug: group.slug ?? null,
            })),
            menus: unit.menus.menus.map((menu) => {
              return {
                currency: menu.currency ?? null,
                description_ja: asText(menu.description?.ja),
                group_key: menu.group_key ?? null,
                group_name_ja: menu.group_key
                  ? (groupNameByKey.get(menu.group_key) ?? '')
                  : '',
                is_signature: Boolean(menu.is_signature),
                kind: 'menu' as const,
                key: menu.key,
                order: menu.order ?? 0,
                price_note: menu.price_note ?? null,
                price_text: asText(menu.price_text),
                thumbnail_url: menu.thumbnail_url ?? null,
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

          const menusOutput: MenusOutput = {
            menus: unifiedResult.menus,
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
    skipped,
    stores: selectedStoreDirNames.length,
  }
}
