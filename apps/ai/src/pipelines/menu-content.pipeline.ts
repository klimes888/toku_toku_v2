import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import pLimit from 'p-limit'

import { createLLMClient } from '../clients/create-llm-client'
import { resolveMenuContentRange } from '../config/ai.config'
import ENV from '../config/env'
import { MenuContentService } from '../services/menu-content.service'
import type {
  MenuContentMeta,
  MenuContentRunOptions,
  MenuContentSummary,
  MenuGroupOutputItem,
  MenuGroupRewriteInput,
  MenuGroupsOutput,
  MenuGroupsPayload,
  MenuOutputItem,
  MenuRewriteInput,
  MenusOutput,
  MenusPayload,
  RewrittenLocalizedField,
  StoreRef,
} from '../types/menu-content.types'
import { chunkArray } from '../utils/batch'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const REPO_ROOT = path.resolve(AI_ROOT, '../..')
const DEFAULT_DATAIZATION_ROOT = path.join(REPO_ROOT, 'crawler/outputs/dataization')
const DEFAULT_OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/store_contents')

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

function asText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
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

async function loadUnit(args: {
  dataizationRoot: string
  storeDirName: string
}): Promise<MenuContentUnit> {
  const { dataizationRoot, storeDirName } = args
  const dataizationDir = path.join(dataizationRoot, storeDirName)

  const [menuGroups, menus] = await Promise.all([
    readJsonFile<MenuGroupsPayload>(path.join(dataizationDir, 'menu_groups.payload.json'), {
      menu_groups: [],
      store_ref: {},
    }),
    readJsonFile<MenusPayload>(path.join(dataizationDir, 'menus.payload.json'), {
      menus: [],
      store_ref: {},
    }),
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

function buildMeta(args: {
  rewriteModel: string
  stats: BuildStats
  translationModel: string
}): MenuContentMeta {
  return {
    generated_at: new Date().toISOString(),
    rewritten_fields: args.stats.rewrittenFields,
    rewrite_model: args.rewriteModel,
    skipped_blank_fields: args.stats.skippedBlankFields,
    sources: ['menu_groups.payload.json', 'menus.payload.json'],
    translated_fields: args.stats.translatedFields,
    translation_model: args.translationModel,
  }
}

async function buildMenuOutput(args: {
  concurrency: number
  menuGroups: MenuGroupOutputItem[]
  menus: MenusPayload['menus']
  requestBatchSize: number
  service: MenuContentService
}): Promise<{ items: MenuOutputItem[]; stats: BuildStats }> {
  const groupNameByKey = new Map(args.menuGroups.map((group) => [group.key, asText(group.name?.ja)]))
  const limit = pLimit(Math.max(1, args.concurrency))
  const stats: BuildStats = {
    rewrittenFields: 0,
    llmRequests: 0,
    skippedBlankFields: 0,
    translatedFields: 0,
  }

  const baseItems = args.menus.map((menu) => {
      const input: MenuRewriteInput = {
        description_ja: asText(menu.description?.ja),
        group_name_ja: menu.group_key ? groupNameByKey.get(menu.group_key) ?? '' : '',
        price_text: asText(menu.price_text),
        title_ja: asText(menu.title?.ja),
        type: menu.type,
      }

      return {
        currency: menu.currency ?? null,
        description: {
          en: '',
          ja: '',
          ko: '',
          source_ja: '',
        },
        group_key: menu.group_key ?? null,
        is_signature: Boolean(menu.is_signature),
        key: menu.key,
        order: menu.order,
        price_amount: menu.price_amount ?? null,
        price_note: menu.price_note ?? null,
        price_text: menu.price_text ?? null,
        thumbnail_url: menu.thumbnail_url ?? null,
        title: {
          en: '',
          ja: '',
          ko: '',
          source_ja: '',
        },
        type: menu.type,
        _input: input,
      }
  })

  const titleJobs = baseItems
    .filter((item) => item._input.title_ja)
    .map((item) => ({
      id: item.key,
      input: item._input,
      sourceText: item._input.title_ja,
    }))
  const descriptionJobs = baseItems
    .filter((item) => item._input.description_ja)
    .map((item) => ({
      id: item.key,
      input: item._input,
      sourceText: item._input.description_ja,
    }))

  stats.rewrittenFields += titleJobs.length + descriptionJobs.length
  stats.translatedFields += titleJobs.length + descriptionJobs.length
  stats.skippedBlankFields += baseItems.length * 2 - titleJobs.length - descriptionJobs.length

  const titleChunks = chunkArray(titleJobs, Math.max(1, args.requestBatchSize))
  const descriptionChunks = chunkArray(descriptionJobs, Math.max(1, args.requestBatchSize))
  const llmRequests = (titleChunks.length + descriptionChunks.length) * 2

  stats.llmRequests += llmRequests

  const [titleMaps, descriptionMaps] = await Promise.all([
    Promise.all(
      titleChunks.map((chunk) =>
        limit(() =>
          args.service.rewriteAndTranslateMenuFieldsBatch({
            field: 'title',
            items: chunk,
          }),
        ),
      ),
    ),
    Promise.all(
      descriptionChunks.map((chunk) =>
        limit(() =>
          args.service.rewriteAndTranslateMenuFieldsBatch({
            field: 'description',
            items: chunk,
          }),
        ),
      ),
    ),
  ])

  const titleById = new Map<string, RewrittenLocalizedField>()
  const descriptionById = new Map<string, RewrittenLocalizedField>()
  for (const map of titleMaps) {
    for (const [id, value] of map.entries()) titleById.set(id, value)
  }
  for (const map of descriptionMaps) {
    for (const [id, value] of map.entries()) descriptionById.set(id, value)
  }

  const items: MenuOutputItem[] = baseItems.map((item) => ({
    currency: item.currency,
    description:
      descriptionById.get(item.key) ??
      ({
        en: '',
        ja: '',
        ko: '',
        source_ja: '',
      } as RewrittenLocalizedField),
    group_key: item.group_key,
    is_signature: item.is_signature,
    key: item.key,
    order: item.order,
    price_amount: item.price_amount,
    price_note: item.price_note,
    price_text: item.price_text,
    thumbnail_url: item.thumbnail_url,
    title:
      titleById.get(item.key) ??
      ({
        en: '',
        ja: '',
        ko: '',
        source_ja: '',
      } as RewrittenLocalizedField),
    type: item.type,
  }))

  return { items, stats }
}

async function buildMenuGroupOutput(args: {
  concurrency: number
  menuGroups: MenuGroupsPayload['menu_groups']
  requestBatchSize: number
  service: MenuContentService
}): Promise<{ items: MenuGroupOutputItem[]; stats: BuildStats }> {
  const limit = pLimit(Math.max(1, args.concurrency))
  const stats: BuildStats = {
    rewrittenFields: 0,
    llmRequests: 0,
    skippedBlankFields: 0,
    translatedFields: 0,
  }

  const baseItems = args.menuGroups.map((group) => {
      const input: MenuGroupRewriteInput = {
        description_ja: asText(group.description?.ja),
        name_ja: asText(group.name?.ja),
      }

      return {
        description: {
          en: '',
          ja: '',
          ko: '',
          source_ja: '',
        },
        key: group.key,
        name: {
          en: '',
          ja: '',
          ko: '',
          source_ja: '',
        },
        order: group.order ?? null,
        slug: group.slug ?? null,
        _input: input,
      }
  })

  const nameJobs = baseItems
    .filter((item) => item._input.name_ja)
    .map((item) => ({
      id: item.key,
      input: item._input,
      sourceText: item._input.name_ja,
    }))
  const descriptionJobs = baseItems
    .filter((item) => item._input.description_ja)
    .map((item) => ({
      id: item.key,
      input: item._input,
      sourceText: item._input.description_ja,
    }))

  stats.rewrittenFields += nameJobs.length + descriptionJobs.length
  stats.translatedFields += nameJobs.length + descriptionJobs.length
  stats.skippedBlankFields += baseItems.length * 2 - nameJobs.length - descriptionJobs.length

  const nameChunks = chunkArray(nameJobs, Math.max(1, args.requestBatchSize))
  const descriptionChunks = chunkArray(descriptionJobs, Math.max(1, args.requestBatchSize))
  const llmRequests = (nameChunks.length + descriptionChunks.length) * 2

  stats.llmRequests += llmRequests

  const [nameMaps, descriptionMaps] = await Promise.all([
    Promise.all(
      nameChunks.map((chunk) =>
        limit(() =>
          args.service.rewriteAndTranslateMenuGroupFieldsBatch({
            field: 'name',
            items: chunk,
          }),
        ),
      ),
    ),
    Promise.all(
      descriptionChunks.map((chunk) =>
        limit(() =>
          args.service.rewriteAndTranslateMenuGroupFieldsBatch({
            field: 'description',
            items: chunk,
          }),
        ),
      ),
    ),
  ])

  const nameById = new Map<string, RewrittenLocalizedField>()
  const descriptionById = new Map<string, RewrittenLocalizedField>()
  for (const map of nameMaps) {
    for (const [id, value] of map.entries()) nameById.set(id, value)
  }
  for (const map of descriptionMaps) {
    for (const [id, value] of map.entries()) descriptionById.set(id, value)
  }

  const items: MenuGroupOutputItem[] = baseItems.map((item) => ({
    description:
      descriptionById.get(item.key) ??
      ({
        en: '',
        ja: '',
        ko: '',
        source_ja: '',
      } as RewrittenLocalizedField),
    key: item.key,
    name:
      nameById.get(item.key) ??
      ({
        en: '',
        ja: '',
        ko: '',
        source_ja: '',
      } as RewrittenLocalizedField),
    order: item.order,
    slug: item.slug,
  }))

  return { items, stats }
}

function addStats(left: BuildStats, right: BuildStats): BuildStats {
  return {
    rewrittenFields: left.rewrittenFields + right.rewrittenFields,
    llmRequests: left.llmRequests + right.llmRequests,
    skippedBlankFields: left.skippedBlankFields + right.skippedBlankFields,
    translatedFields: left.translatedFields + right.translatedFields,
  }
}

export async function runMenuContentPipeline(
  options: MenuContentRunOptions = {},
): Promise<MenuContentSummary> {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const rewriteModel =
    ENV.MENU_CONTENT_REWRITE_MODEL || (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL)
  const translationModel =
    ENV.MENU_CONTENT_TRANSLATE_MODEL || (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL)

  const dataizationRoot = await resolveLatestRunRoot(DEFAULT_DATAIZATION_ROOT)
  const outputRoot = path.join(DEFAULT_OUTPUT_ROOT, formatTimestamp(new Date()))
  const entries = await readdir(dataizationRoot, { withFileTypes: true })
  const allStoreDirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  const { start, end } = resolveMenuContentRange({
    end: options.end,
    start: options.start,
  })

  const selectedStoreDirNames = (options.storeDirNames?.length ? options.storeDirNames : allStoreDirNames).slice(
    start,
    end,
  )

  const client = createLLMClient(provider)
  const concurrency = Math.max(1, options.concurrency ?? 6)
  const batchSize = Math.max(1, options.batchSize ?? ENV.BATCH_SIZE)
  const requestBatchSize = Math.max(1, options.requestBatchSize ?? ENV.MENU_CONTENT_REQUEST_BATCH_SIZE)
  const batches = chunkArray(selectedStoreDirNames, batchSize)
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

          if (options.dryRun) {
            skipped += 1
            const inputSnapshot = {
              menu_groups: unit.menuGroups.menu_groups,
              menus: unit.menus.menus,
              store_ref: getStoreRef(unit),
            }
            await writeJson(path.join(outputRoot, storeDirName, 'menus.input.json'), inputSnapshot)
            console.log('[menu-content] store dry-run snapshot written', {
              store: storeDirName,
            })
            return
          }

          storeService = new MenuContentService(client, rewriteModel, translationModel)
          const menuGroupsResult = await buildMenuGroupOutput({
            concurrency,
            menuGroups: unit.menuGroups.menu_groups,
            requestBatchSize,
            service: storeService,
          })
          const menusResult = await buildMenuOutput({
            concurrency,
            menuGroups: menuGroupsResult.items,
            menus: unit.menus.menus,
            requestBatchSize,
            service: storeService,
          })

          const combinedStats = addStats(menusResult.stats, menuGroupsResult.stats)
          llmRequests += combinedStats.llmRequests
          const storeRef = getStoreRef(unit)
          const meta = buildMeta({
            rewriteModel,
            stats: combinedStats,
            translationModel,
          })

          const menusOutput: MenusOutput = {
            menus: menusResult.items,
            meta,
            store_ref: storeRef,
          }

          const menuGroupsOutput: MenuGroupsOutput = {
            menu_groups: menuGroupsResult.items,
            meta,
            store_ref: storeRef,
          }

          await Promise.all([
            writeJson(path.join(outputRoot, storeDirName, 'menus.ai.json'), menusOutput),
            writeJson(path.join(outputRoot, storeDirName, 'menu_groups.ai.json'), menuGroupsOutput),
            writeJson(path.join(outputRoot, storeDirName, 'menus.meta.json'), meta),
          ])

          processed += 1
          console.log('[menu-content] store completed', {
            rewrittenFields: combinedStats.rewrittenFields,
            llmRequests: combinedStats.llmRequests,
            skippedBlankFields: combinedStats.skippedBlankFields,
            store: storeDirName,
            translatedFields: combinedStats.translatedFields,
          })
        } catch (error) {
          if (storeService) {
            llmRequests += storeService.getLlmRequestCount()
          }
          failed += 1
          console.error('[menu-content] store failed', {
            error: error instanceof Error ? error.message : String(error),
            llmRequests: storeService?.getLlmRequestCount() ?? 0,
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
    llmRequests,
    outputRoot,
    processed,
    skipped,
    stores: selectedStoreDirNames.length,
  }
}
