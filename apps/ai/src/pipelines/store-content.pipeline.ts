import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createLLMClient } from '../clients/create-llm-client'
import { resolveStoreContentRange } from '../config/ai.config'
import ENV from '../config/env'
import { StoreContentService } from '../services/store-content.service'
import type {
  MenuGroup,
  MenuGroupsPayload,
  MenusPayload,
  PaymentsPayload,
  RatingPayload,
  RepresentativeMenu,
  StoreCategoriesOutput,
  StoreContentInput,
  StoreContentOutput,
  StoreContentRunOptions,
  StoreContentSummary,
  StorePayload,
  StoreRef,
} from '../types/store-content.types'
import { chunkArray } from '../utils/batch'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const REPO_ROOT = path.resolve(AI_ROOT, '../..')
const DEFAULT_DATAIZATION_ROOT = path.join(REPO_ROOT, 'crawler/outputs/dataization')
const DEFAULT_CATEGORIZATION_ROOT = path.join(AI_ROOT, 'outputs/categorization')
const DEFAULT_OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/translation')

type StoreContentUnit = {
  menuGroups: MenuGroupsPayload
  menus: MenusPayload
  payments: PaymentsPayload
  ratings: RatingPayload
  store: StorePayload
  storeCategories: StoreCategoriesOutput | null
  storeDirName: string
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
  categorizationRoot: string
  dataizationRoot: string
  storeDirName: string
}): Promise<StoreContentUnit> {
  const { categorizationRoot, dataizationRoot, storeDirName } = args
  const dataizationDir = path.join(dataizationRoot, storeDirName)
  const categorizationDir = path.join(categorizationRoot, storeDirName)

  const [store, menuGroups, menus, payments, ratings, storeCategories] = await Promise.all([
    readJsonFile<StorePayload>(path.join(dataizationDir, 'store.payload.json'), { store_ref: {} }),
    readJsonFile<MenuGroupsPayload>(path.join(dataizationDir, 'menu_groups.payload.json'), {
      menu_groups: [],
      store_ref: {},
    }),
    readJsonFile<MenusPayload>(path.join(dataizationDir, 'menus.payload.json'), {
      menus: [],
      store_ref: {},
    }),
    readJsonFile<PaymentsPayload>(path.join(dataizationDir, 'payments.payload.json'), {
      payments: [],
      store_ref: {},
    }),
    readJsonFile<RatingPayload>(path.join(dataizationDir, 'ratings.payload.json'), {
      ratings: [],
      store_ref: {},
    }),
    readJsonFile<StoreCategoriesOutput | null>(
      path.join(categorizationDir, 'store_categories.ai.json'),
      null,
    ),
  ])

  return {
    menuGroups,
    menus,
    payments,
    ratings,
    store,
    storeCategories,
    storeDirName,
  }
}

function getStoreRef(unit: StoreContentUnit): StoreRef {
  return unit.store.store_ref ?? unit.menus.store_ref ?? unit.payments.store_ref ?? unit.ratings.store_ref ?? {}
}

function pickRepresentativeMenus(menus: MenusPayload['menus'], menuGroups: MenuGroup[]): RepresentativeMenu[] {
  const groupNameByKey = new Map(menuGroups.map((group) => [group.key, asText(group.name?.ja)]))
  const sorted = [...menus].sort((left, right) => {
    const leftSignature = left.is_signature ? 1 : 0
    const rightSignature = right.is_signature ? 1 : 0
    if (leftSignature !== rightSignature) {
      return rightSignature - leftSignature
    }

    const leftPrice = left.price_amount ?? 0
    const rightPrice = right.price_amount ?? 0
    if (leftPrice !== rightPrice) {
      return rightPrice - leftPrice
    }

    return left.order - right.order
  })

  const picked: RepresentativeMenu[] = []
  const seenGroups = new Set<string>()

  for (const menu of sorted) {
    if (picked.length >= 10) break
    const titleJa = asText(menu.title?.ja)
    if (!titleJa) continue
    const groupKey = menu.group_key ?? '__ungrouped__'
    if (seenGroups.has(groupKey) && picked.length >= 6 && !menu.is_signature) {
      continue
    }

    seenGroups.add(groupKey)
    picked.push({
      description_ja: asText(menu.description?.ja),
      group_name_ja: menu.group_key ? groupNameByKey.get(menu.group_key) ?? '' : '',
      is_signature: Boolean(menu.is_signature),
      key: menu.key,
      price_text: asText(menu.price_text),
      title_ja: titleJa,
      type: menu.type,
    })
  }

  return picked
}

function buildStoreContentInput(unit: StoreContentUnit): StoreContentInput {
  return {
    menu_groups: unit.menuGroups.menu_groups.map((group) => ({
      description_ja: asText(group.description?.ja),
      key: group.key,
      name_ja: asText(group.name?.ja),
    })),
    payments: unit.payments.payments.map((payment) => ({
      label: asText(payment.descript),
      type: payment.type,
      value: payment.value,
    })),
    ratings: unit.ratings.ratings
      .filter((rating) => rating.section === 'average')
      .map((rating) => ({
        score: rating.ratings,
        type: rating.type,
      })),
    representative_menus: pickRepresentativeMenus(unit.menus.menus, unit.menuGroups.menu_groups),
    store: {
      address_ja: unit.store.address?.ja ?? {},
      categories: unit.storeCategories?.categories ?? [],
      descript_ja: asText(unit.store.descript?.ja),
      name_ja: asText(unit.store.name?.ja),
      price_avg: asText(unit.store.price_avg),
      sub_descript_ja: asText(unit.store.sub_descript?.ja),
      summary_ja: asText(unit.store.summary?.ja),
      total_rating: unit.store.total_rating ?? null,
    },
    store_ref: getStoreRef(unit),
  }
}

async function writeJson(filePath: string, payload: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
}

export async function runStoreContentPipeline(
  options: StoreContentRunOptions = {},
): Promise<StoreContentSummary> {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const generationModel =
    ENV.STORE_CONTENT_GENERATE_MODEL || (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL)
  const translationModel =
    ENV.STORE_CONTENT_TRANSLATE_MODEL || (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL)

  const dataizationRoot = await resolveLatestRunRoot(DEFAULT_DATAIZATION_ROOT)
  const categorizationRoot = await resolveLatestRunRoot(DEFAULT_CATEGORIZATION_ROOT)
  const outputRoot = path.join(DEFAULT_OUTPUT_ROOT, formatTimestamp(new Date()))
  const entries = await readdir(dataizationRoot, { withFileTypes: true })
  const allStoreDirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  const { start, end } = resolveStoreContentRange({
    end: options.end,
    start: options.start,
  })

  const selectedStoreDirNames = (options.storeDirNames?.length ? options.storeDirNames : allStoreDirNames).slice(
    start,
    end,
  )

  const client = createLLMClient(provider)
  const service = new StoreContentService(client, generationModel, translationModel)
  const batchSize = Math.max(1, options.batchSize ?? ENV.BATCH_SIZE)
  const batches = chunkArray(selectedStoreDirNames, batchSize)
  let failed = 0
  let processed = 0
  let skipped = 0

  for (const [batchIndex, batch] of batches.entries()) {
    console.log('[store-content] batch started', {
      batch: batchIndex + 1,
      batchSize,
      stores: batch.length,
      totalBatches: batches.length,
    })

    const before = { failed, processed, skipped }

    await Promise.all(
      batch.map(async (storeDirName, batchOffset) => {
        const current = batchIndex * batchSize + batchOffset + 1

        console.log('[store-content] store started', {
          current,
          store: storeDirName,
          total: selectedStoreDirNames.length,
        })

        try {
          const unit = await loadUnit({
            categorizationRoot,
            dataizationRoot,
            storeDirName,
          })
          const input = buildStoreContentInput(unit)

          if (options.dryRun) {
            skipped += 1
            await writeJson(path.join(outputRoot, storeDirName, 'store_content.input.json'), input)
            console.log('[store-content] store dry-run snapshot written', {
              store: storeDirName,
            })
            return
          }

          const generated = await service.generateJapaneseContent(input)
          const [name, descript, summary, address] = await Promise.all([
            service.translateField({ field: 'name', sourceText: input.store.name_ja }),
            service.translateField({ field: 'descript', sourceText: generated.descript_ja }),
            service.translateField({ field: 'summary', sourceText: generated.summary_ja }),
            service.translateAddress(input.store.address_ja),
          ])

          const output: StoreContentOutput = {
            address,
            descript: {
              en: asText(descript.en),
              ja: generated.descript_ja,
              ko: asText(descript.ko),
            },
            meta: {
              generated_at: new Date().toISOString(),
              generation_model: generationModel,
              sources: [
                'store.payload.json',
                'menu_groups.payload.json',
                'menus.payload.json',
                'payments.payload.json',
                'ratings.payload.json',
                'store_categories.ai.json',
              ],
              translation_model: translationModel,
            },
            name: {
              en: asText(name.en),
              ja: input.store.name_ja,
              ko: asText(name.ko),
            },
            store_ref: input.store_ref,
            summary: {
              en: asText(summary.en),
              ja: generated.summary_ja,
              ko: asText(summary.ko),
            },
          }

          await writeJson(path.join(outputRoot, storeDirName, 'store_content.ai.json'), output)
          processed += 1
          console.log('[store-content] store completed', {
            descriptJaLength: output.descript.ja.length,
            store: storeDirName,
            summaryJaLength: output.summary.ja.length,
          })
        } catch (error) {
          failed += 1
          console.error('[store-content] store failed', {
            error: error instanceof Error ? error.message : String(error),
            store: storeDirName,
          })
        }
      }),
    )

    console.log('[store-content] batch completed', {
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
