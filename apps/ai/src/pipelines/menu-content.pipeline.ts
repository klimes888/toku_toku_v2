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
  StoreRef,
} from '../types/menu-content.types'
import { chunkArray } from '../utils/batch'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const REPO_ROOT = path.resolve(AI_ROOT, '../..')
const DEFAULT_DATAIZATION_ROOT = path.join(REPO_ROOT, 'crawler/outputs/dataization')
const DEFAULT_OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/translation')

type MenuContentUnit = {
  menuGroups: MenuGroupsPayload
  menus: MenusPayload
  storeDirName: string
}

type BuildStats = {
  rewrittenFields: number
  skippedBlankFields: number
  translatedFields: number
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

async function loadUnit(storeDirName: string): Promise<MenuContentUnit> {
  const dataizationDir = path.join(DEFAULT_DATAIZATION_ROOT, storeDirName)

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
  menuGroups: MenuGroupsPayload['menu_groups']
  menus: MenusPayload['menus']
  service: MenuContentService
}): Promise<{ items: MenuOutputItem[]; stats: BuildStats }> {
  const groupNameByKey = new Map(args.menuGroups.map((group) => [group.key, asText(group.name?.ja)]))
  const limit = pLimit(Math.max(1, args.concurrency))
  const stats: BuildStats = {
    rewrittenFields: 0,
    skippedBlankFields: 0,
    translatedFields: 0,
  }

  const items = await Promise.all(
    args.menus.map((menu) =>
      limit(async () => {
      const input: MenuRewriteInput = {
        description_ja: asText(menu.description?.ja),
        group_name_ja: menu.group_key ? groupNameByKey.get(menu.group_key) ?? '' : '',
        price_text: asText(menu.price_text),
        title_ja: asText(menu.title?.ja),
        type: menu.type,
      }

      const titleSource = input.title_ja
      const descriptionSource = input.description_ja

      const [title, description] = await Promise.all([
        titleSource
          ? args.service.rewriteAndTranslateMenuField({
              field: 'title',
              input,
              sourceText: titleSource,
            })
          : Promise.resolve({
              en: '',
              ja: '',
              ko: '',
              source_ja: '',
            }),
        descriptionSource
          ? args.service.rewriteAndTranslateMenuField({
              field: 'description',
              input,
              sourceText: descriptionSource,
            })
          : Promise.resolve({
              en: '',
              ja: '',
              ko: '',
              source_ja: '',
            }),
      ])

      if (titleSource) {
        stats.rewrittenFields += 1
        stats.translatedFields += 1
      } else {
        stats.skippedBlankFields += 1
      }

      if (descriptionSource) {
        stats.rewrittenFields += 1
        stats.translatedFields += 1
      } else {
        stats.skippedBlankFields += 1
      }

      return {
        currency: menu.currency ?? null,
        description,
        group_key: menu.group_key ?? null,
        is_signature: Boolean(menu.is_signature),
        key: menu.key,
        order: menu.order,
        price_amount: menu.price_amount ?? null,
        price_note: menu.price_note ?? null,
        price_text: menu.price_text ?? null,
        thumbnail_url: menu.thumbnail_url ?? null,
        title,
        type: menu.type,
      }
      }),
    ),
  )

  return { items, stats }
}

async function buildMenuGroupOutput(args: {
  concurrency: number
  menuGroups: MenuGroupsPayload['menu_groups']
  service: MenuContentService
}): Promise<{ items: MenuGroupOutputItem[]; stats: BuildStats }> {
  const limit = pLimit(Math.max(1, args.concurrency))
  const stats: BuildStats = {
    rewrittenFields: 0,
    skippedBlankFields: 0,
    translatedFields: 0,
  }

  const items = await Promise.all(
    args.menuGroups.map((group) =>
      limit(async () => {
      const input: MenuGroupRewriteInput = {
        description_ja: asText(group.description?.ja),
        name_ja: asText(group.name?.ja),
      }

      const nameSource = input.name_ja
      const descriptionSource = input.description_ja

      const [name, description] = await Promise.all([
        nameSource
          ? args.service.rewriteAndTranslateMenuGroupField({
              field: 'name',
              input,
              sourceText: nameSource,
            })
          : Promise.resolve({
              en: '',
              ja: '',
              ko: '',
              source_ja: '',
            }),
        descriptionSource
          ? args.service.rewriteAndTranslateMenuGroupField({
              field: 'description',
              input,
              sourceText: descriptionSource,
            })
          : Promise.resolve({
              en: '',
              ja: '',
              ko: '',
              source_ja: '',
            }),
      ])

      if (nameSource) {
        stats.rewrittenFields += 1
        stats.translatedFields += 1
      } else {
        stats.skippedBlankFields += 1
      }

      if (descriptionSource) {
        stats.rewrittenFields += 1
        stats.translatedFields += 1
      } else {
        stats.skippedBlankFields += 1
      }

      return {
        description,
        key: group.key,
        name,
        order: group.order ?? null,
        slug: group.slug ?? null,
      }
      }),
    ),
  )

  return { items, stats }
}

function addStats(left: BuildStats, right: BuildStats): BuildStats {
  return {
    rewrittenFields: left.rewrittenFields + right.rewrittenFields,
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

  const entries = await readdir(DEFAULT_DATAIZATION_ROOT, { withFileTypes: true })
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
  const service = new MenuContentService(client, rewriteModel, translationModel)
  const concurrency = Math.max(1, options.concurrency ?? 6)
  const batchSize = Math.max(1, options.batchSize ?? ENV.BATCH_SIZE)
  const batches = chunkArray(selectedStoreDirNames, batchSize)
  let failed = 0
  let processed = 0
  let skipped = 0

  for (const [batchIndex, batch] of batches.entries()) {
    console.log('[menu-content] batch started', {
      batch: batchIndex + 1,
      batchSize,
      stores: batch.length,
      totalBatches: batches.length,
    })

    const before = { failed, processed, skipped }

    await Promise.all(
      batch.map(async (storeDirName, batchOffset) => {
        const current = batchIndex * batchSize + batchOffset + 1

        console.log('[menu-content] store started', {
          current,
          store: storeDirName,
          total: selectedStoreDirNames.length,
        })

        try {
          const unit = await loadUnit(storeDirName)

          if (options.dryRun) {
            skipped += 1
            const inputSnapshot = {
              menu_groups: unit.menuGroups.menu_groups,
              menus: unit.menus.menus,
              store_ref: getStoreRef(unit),
            }
            await writeJson(path.join(DEFAULT_OUTPUT_ROOT, storeDirName, 'menus.input.json'), inputSnapshot)
            console.log('[menu-content] store dry-run snapshot written', {
              store: storeDirName,
            })
            return
          }

          const [menusResult, menuGroupsResult] = await Promise.all([
            buildMenuOutput({
              concurrency,
              menuGroups: unit.menuGroups.menu_groups,
              menus: unit.menus.menus,
              service,
            }),
            buildMenuGroupOutput({
              concurrency,
              menuGroups: unit.menuGroups.menu_groups,
              service,
            }),
          ])

          const combinedStats = addStats(menusResult.stats, menuGroupsResult.stats)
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
            writeJson(path.join(DEFAULT_OUTPUT_ROOT, storeDirName, 'menus.ai.json'), menusOutput),
            writeJson(path.join(DEFAULT_OUTPUT_ROOT, storeDirName, 'menu_groups.ai.json'), menuGroupsOutput),
            writeJson(path.join(DEFAULT_OUTPUT_ROOT, storeDirName, 'menus.meta.json'), meta),
          ])

          processed += 1
          console.log('[menu-content] store completed', {
            rewrittenFields: combinedStats.rewrittenFields,
            skippedBlankFields: combinedStats.skippedBlankFields,
            store: storeDirName,
            translatedFields: combinedStats.translatedFields,
          })
        } catch (error) {
          failed += 1
          console.error('[menu-content] store failed', {
            error: error instanceof Error ? error.message : String(error),
            store: storeDirName,
          })
        }
      }),
    )

    console.log('[menu-content] batch completed', {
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
    outputRoot: DEFAULT_OUTPUT_ROOT,
    processed,
    skipped,
    stores: selectedStoreDirNames.length,
  }
}
