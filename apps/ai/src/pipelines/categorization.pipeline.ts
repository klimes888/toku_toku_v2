import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pLimit from 'p-limit'

import { createLLMClient } from '../clients/create-llm-client'
import { resolveRange } from '../config/ai.config'
import ENV from '../config/env'
import { CategorizationService } from '../services/categorization.service'
import { MenuContentService } from '../services/menu-content.service'
import type {
  CategoryCandidate,
  CategorizationRunOptions,
  CategorizationSummary,
  BuildStats,
  MenuCategorizationOutput,
  MenuGroupsSeedPayload,
  MenusSeedPayload,
  SeatsSeedPayload,
  SeatCategorizationOutput,
  StoreCategorizationOutput,
  StoreLocationCategorizationOutput,
  StoreSeedPayload,
} from '../types/categorization.types'
import type {
  MenuContentMeta,
  MenuContentBatchGroupInput,
  MenuContentBatchMenuInput,
  MenuGroupOutputItem,
  MenuGroupsOutput,
  MenuOutputItem,
  MenusOutput,
  MenuGroupRewriteInput,
  MenuRewriteInput,
  RewrittenLocalizedField,
} from '../types/menu-content.types'
import { buildLocationCategories } from '../../../server/src/app/(payload)/admin/seed/data/LocationCategories'
import { drink_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/drink_categories'
import { food_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/food_categories'
import { seat_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/seat_categories'
import { store_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/store_categories'
import { chunkArray } from '../utils/batch'
import { isPriceOnlyText } from '../services/preprocess.service'
import {
  resolveBundleInputDataRoot,
  resolveBundledOutputDatasetRoot,
} from '../utils/bundle-paths'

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

function asText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function buildMenuMeta(args: {
  rawResponses?: string[]
  rewriteModel: string
  stats: BuildStats
  translationModel: string
  validJson?: boolean
}): MenuContentMeta {
  return {
    generated_at: new Date().toISOString(),
    raw_response: args.rawResponses?.find((value) => Boolean(value)) ?? null,
    raw_responses: args.rawResponses?.length ? args.rawResponses : null,
    valid_json: args.validJson ?? true,
    rewritten_fields: args.stats.rewrittenFields,
    rewrite_model: args.rewriteModel,
    skipped_blank_fields: args.stats.skippedBlankFields,
    sources: ['menu_groups.payload.json', 'menus.payload.json'],
    translated_fields: args.stats.translatedFields,
    translation_model: args.translationModel,
  }
}

function addStats(left: BuildStats, right: BuildStats): BuildStats {
  return {
    rewrittenFields: left.rewrittenFields + right.rewrittenFields,
    skippedBlankFields: left.skippedBlankFields + right.skippedBlankFields,
    translatedFields: left.translatedFields + right.translatedFields,
  }
}

async function buildMenuContentOutputs(args: {
  concurrency: number
  menuGroups: CategorizationUnit['menuGroups']['menu_groups']
  menus: CategorizationUnit['menus']['menus']
  requestBatchSize: number
  service: MenuContentService
}): Promise<{
  groups: MenuGroupOutputItem[]
  menus: MenuOutputItem[]
  rawResponses: string[]
  stats: BuildStats
  validJson: boolean
}> {
  const limit = pLimit(Math.max(1, args.concurrency))
  const stats: BuildStats = {
    rewrittenFields: 0,
    skippedBlankFields: 0,
    translatedFields: 0,
  }

  const groupInputs = args.menuGroups.map((group) => {
    const input: MenuContentBatchGroupInput = {
      description_ja: asText(group.description?.ja),
      key: group.key,
      name_ja: asText(group.name?.ja),
      order: group.order ?? null,
      slug: group.slug ?? null,
    }

    return input
  })

  const menuInputs = args.menus.map((menu) => {
    const input: MenuContentBatchMenuInput = {
      currency: menu.currency ?? null,
      description_ja: asText(menu.description?.ja),
      group_key: menu.group_key ?? null,
      is_signature: menu.is_signature ?? null,
      key: menu.key,
      order: menu.order ?? 0,
      price_amount: menu.price_amount ?? null,
      price_note: menu.price_note ?? null,
      price_text: asText(menu.price_text),
      thumbnail_url: menu.thumbnail_url ?? null,
      title_ja: asText(menu.title?.ja),
      type: menu.type,
    }

    return input
  })

  const groupNameJobs = groupInputs.filter((item) => item.name_ja).length
  const groupDescriptionJobs = groupInputs.filter((item) => item.description_ja).length
  const menuTitleJobs = menuInputs.filter((item) => item.title_ja).length
  const menuDescriptionJobs = menuInputs.filter((item) => item.description_ja).length

  stats.rewrittenFields +=
    groupNameJobs + groupDescriptionJobs + menuTitleJobs + menuDescriptionJobs
  stats.translatedFields +=
    groupNameJobs + groupDescriptionJobs + menuTitleJobs + menuDescriptionJobs
  stats.skippedBlankFields +=
    (groupInputs.length * 2 - groupNameJobs - groupDescriptionJobs) +
    (menuInputs.length * 2 - menuTitleJobs - menuDescriptionJobs)

  const queue = [
    ...groupInputs.map((item) => ({ kind: 'group' as const, item })),
    ...menuInputs.map((item) => ({ kind: 'menu' as const, item })),
  ]
  const chunks = chunkArray(queue, Math.max(1, args.requestBatchSize))

  const groupByKey = new Map<string, MenuGroupOutputItem>()
  const menuByKey = new Map<string, MenuOutputItem>()
  const rawResponses: string[] = []
  let validJson = true

  await Promise.all(
    chunks.map((chunk, index) =>
      limit(async () => {
        const chunkGroups = chunk
          .filter((entry) => entry.kind === 'group')
          .map((entry) => entry.item)
        const chunkMenus = chunk
          .filter((entry) => entry.kind === 'menu')
          .map((entry) => entry.item)

        console.log('[categorization] menu content chunk started', {
          chunk: index + 1,
          chunks: chunks.length,
          groups: chunkGroups.length,
          menus: chunkMenus.length,
        })

        const result = await args.service.rewriteAndTranslateMenuContentBatch({
          groups: chunkGroups,
          menus: chunkMenus,
        })

        if (!result.valid_json) {
          validJson = false
          if (result.raw_response) {
            rawResponses.push(result.raw_response)
          }
        }

        for (const item of result.menu_groups) {
          groupByKey.set(item.key, item)
        }

        for (const item of result.menus) {
          menuByKey.set(item.key, item)
        }

        console.log('[categorization] menu content chunk completed', {
          chunk: index + 1,
          chunks: chunks.length,
          groups: chunkGroups.length,
          menus: chunkMenus.length,
          validJson: result.valid_json,
        })
      }),
    ),
  )

  const groupItems = args.menuGroups.map((group) => {
    const item = groupByKey.get(group.key)
    return (
      item ?? {
        description: {
          en: '',
          ja: '',
          ko: '',
          source_ja: asText(group.description?.ja),
        },
        key: group.key,
        name: {
          en: '',
          ja: '',
          ko: '',
          source_ja: asText(group.name?.ja),
        },
        order: group.order ?? 0,
        slug: group.slug ?? null,
      }
    )
  })

  const menuItems = args.menus.map((menu) => {
    const item = menuByKey.get(menu.key)
    return (
      item ?? {
        currency: menu.currency ?? null,
        description: {
          en: '',
          ja: '',
          ko: '',
          source_ja: asText(menu.description?.ja),
        },
        description_has_price: false,
        group_key: menu.group_key ?? null,
        is_signature: Boolean(menu.is_signature),
        key: menu.key,
        order: menu.order ?? 0,
        price_amount: menu.price_amount ?? null,
        price_amount_from_text: menu.price_amount ?? null,
        price_in_description: false,
        price_in_title: false,
        price_note: menu.price_note ?? null,
        price_text: menu.price_text ?? null,
        source_type: menu.type,
        thumbnail_url: menu.thumbnail_url ?? null,
        title: {
          en: '',
          ja: '',
          ko: '',
          source_ja: asText(menu.title?.ja),
        },
        title_has_price: false,
        type: menu.type,
      }
    )
  })

  return {
    groups: groupItems,
    menus: menuItems,
    rawResponses,
    stats,
    validJson,
  }
}

async function buildMenuGroupOutput(args: {
  concurrency: number
  menuGroups: CategorizationUnit['menuGroups']['menu_groups']
  requestBatchSize: number
  service: MenuContentService
}): Promise<{ items: MenuGroupOutputItem[]; stats: BuildStats }> {
  const limit = pLimit(Math.max(1, args.concurrency))
  const stats: BuildStats = {
    rewrittenFields: 0,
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

  const [nameMaps, descriptionMaps] = await Promise.all([
    Promise.all(
      nameChunks.map((chunk, index) =>
        limit(async () => {
          console.log('[categorization] menu group rewrite chunk started', {
            chunk: index + 1,
            chunks: nameChunks.length,
            field: 'name',
            items: chunk.length,
          })

          const result =
            await args.service.rewriteAndTranslateMenuGroupFieldsBatch({
              field: 'name',
              items: chunk,
            })

          console.log('[categorization] menu group rewrite chunk completed', {
            chunk: index + 1,
            chunks: nameChunks.length,
            field: 'name',
            items: chunk.length,
          })

          return result
        }),
      ),
    ),
    Promise.all(
      descriptionChunks.map((chunk, index) =>
        limit(async () => {
          console.log('[categorization] menu group rewrite chunk started', {
            chunk: index + 1,
            chunks: descriptionChunks.length,
            field: 'description',
            items: chunk.length,
          })

          const result =
            await args.service.rewriteAndTranslateMenuGroupFieldsBatch({
              field: 'description',
              items: chunk,
            })

          console.log('[categorization] menu group rewrite chunk completed', {
            chunk: index + 1,
            chunks: descriptionChunks.length,
            field: 'description',
            items: chunk.length,
          })

          return result
        }),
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
    order: item.order ?? 0,
    slug: item.slug,
  }))

  return { items, stats }
}

async function buildMenuOutput(args: {
  concurrency: number
  menuGroups: MenuGroupOutputItem[]
  menus: CategorizationUnit['menus']['menus']
  requestBatchSize: number
  service: MenuContentService
  typeReviewByKey: Map<
    string,
    {
      hasPriceInTitle: boolean
      normalizedType: MenuOutputItem['type']
      reasoningSummary: string | null
    }
  >
}): Promise<{ items: MenuOutputItem[]; stats: BuildStats }> {
  const groupNameByKey = new Map(args.menuGroups.map((group) => [group.key, asText(group.name?.ja)]))
  const limit = pLimit(Math.max(1, args.concurrency))
  const stats: BuildStats = {
    rewrittenFields: 0,
    skippedBlankFields: 0,
    translatedFields: 0,
  }

  const baseItems = args.menus.map((menu) => {
    const review = args.typeReviewByKey.get(menu.key)
    const normalizedType = review?.normalizedType ?? menu.type
    const input: MenuRewriteInput = {
      description_ja: asText(menu.description?.ja),
      group_name_ja: menu.group_key ? groupNameByKey.get(menu.group_key) ?? '' : '',
      price_text: asText(menu.price_text),
      title_is_price_only: isPriceOnlyText(asText(menu.title?.ja)),
      title_ja: asText(menu.title?.ja),
      type: normalizedType,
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
      source_type: menu.type,
      thumbnail_url: menu.thumbnail_url ?? null,
      title: {
        en: '',
        ja: '',
        ko: '',
        source_ja: '',
      },
      type: normalizedType,
      title_has_price: review?.hasPriceInTitle ?? null,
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

  const [titleMaps, descriptionMaps] = await Promise.all([
    Promise.all(
      titleChunks.map((chunk, index) =>
        limit(async () => {
          console.log('[categorization] menu rewrite chunk started', {
            chunk: index + 1,
            chunks: titleChunks.length,
            field: 'title',
            items: chunk.length,
          })

          const result = await args.service.rewriteAndTranslateMenuFieldsBatch({
            field: 'title',
            items: chunk,
          })

          console.log('[categorization] menu rewrite chunk completed', {
            chunk: index + 1,
            chunks: titleChunks.length,
            field: 'title',
            items: chunk.length,
          })

          return result
        }),
      ),
    ),
    Promise.all(
      descriptionChunks.map((chunk, index) =>
        limit(async () => {
          console.log('[categorization] menu rewrite chunk started', {
            chunk: index + 1,
            chunks: descriptionChunks.length,
            field: 'description',
            items: chunk.length,
          })

          const result =
            await args.service.rewriteAndTranslateMenuFieldsBatch({
              field: 'description',
              items: chunk,
            })

          console.log('[categorization] menu rewrite chunk completed', {
            chunk: index + 1,
            chunks: descriptionChunks.length,
            field: 'description',
            items: chunk.length,
          })

          return result
        }),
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
    order: item.order ?? 0,
    price_amount: item.price_amount,
    price_note: item.price_note,
    price_text: item.price_text,
    source_type: item.source_type,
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
    title_has_price: item.title_has_price,
  }))

  return { items, stats }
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
  const outputRoot = path.join(outputDatasetRoot, formatTimestamp(new Date()))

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
    start - 1,
    end,
  )

  const aiClient = createLLMClient(provider)
  const service = new CategorizationService(aiClient, model)
  const rewriteModel =
    ENV.MENU_CONTENT_REWRITE_MODEL ||
    (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL)
  const translationModel =
    ENV.MENU_CONTENT_TRANSLATE_MODEL ||
    (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL)
  const menuService = new MenuContentService(aiClient, rewriteModel, translationModel)
  const concurrency = Math.max(1, options.concurrency ?? 6)
  const requestBatchSize = Math.max(
    1,
    options.requestBatchSize ?? ENV.MENU_CONTENT_REQUEST_BATCH_SIZE,
  )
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
          console.log('[categorization] store unit loaded', {
            menuGroups: unit.menuGroups.menu_groups?.length ?? 0,
            menus: unit.menus.menus?.length ?? 0,
            seats: unit.seats.seats?.length ?? 0,
            store: storeDirName,
          })

          const seatOutput: SeatCategorizationOutput = {
            seat_categories: service.categorizeSeats(unit.seats.seats ?? []),
            store_ref: storeRef,
          }
          await writeJson(path.join(outDir, 'seat_categories.json'), seatOutput)
          console.log('[categorization] seat categories written', {
            store: storeDirName,
            seatCategories: seatOutput.seat_categories.length,
          })

          if (options.dryRun) {
            skipped += 1
            console.log('[categorization] store dry-run snapshot written', {
              store: storeDirName,
            })
            return
          }

          console.log('[categorization] store taxonomy categorization started', {
            store: storeDirName,
          })
          const taxonomyResult = await service.categorizeStoreBundle({
            categories: storeCandidates,
            locationCategories: locationCandidates,
            menuGroups: unit.menuGroups.menu_groups ?? [],
            menus: unit.menus.menus ?? [],
            store: unit.store,
          })
          console.log('[categorization] store taxonomy categorization completed', {
            store: storeDirName,
            locationCategories:
              taxonomyResult.store_location_categories.categories.length,
            menuCategories: taxonomyResult.menu_categories.length,
            storeCategories: taxonomyResult.store_categories.categories.length,
          })

          console.log('[categorization] menu content enrichment started', {
            store: storeDirName,
          })
          const menuContentResult = await buildMenuContentOutputs({
            concurrency,
            menuGroups: unit.menuGroups.menu_groups ?? [],
            menus: unit.menus.menus ?? [],
            requestBatchSize,
            service: menuService,
          })
          console.log('[categorization] menu content enrichment completed', {
            store: storeDirName,
            rewrittenFields: menuContentResult.stats.rewrittenFields,
            menuGroupsValidJson: menuContentResult.validJson,
          })

          const storeOutput: StoreCategorizationOutput = {
            categories: taxonomyResult.store_categories.categories,
            confidence: taxonomyResult.store_categories.confidence,
            model,
            raw_response: taxonomyResult.raw_response,
            reasoning_summary: taxonomyResult.store_categories.reasoning_summary,
            valid_json: taxonomyResult.valid_json,
            store_ref: storeRef,
          }

          const storeLocationOutput: StoreLocationCategorizationOutput = {
            categories: taxonomyResult.store_location_categories.categories,
            confidence: taxonomyResult.store_location_categories.confidence,
            model,
            raw_response: taxonomyResult.raw_response,
            reasoning_summary:
              taxonomyResult.store_location_categories.reasoning_summary,
            valid_json: taxonomyResult.valid_json,
            store_ref: storeRef,
          }

          const menuOutput: MenuCategorizationOutput = {
            menu_categories: taxonomyResult.menu_categories,
            model,
            raw_response: taxonomyResult.raw_response,
            valid_json: taxonomyResult.valid_json,
            store_ref: storeRef,
          }

          const menusOutput: MenusOutput = {
            meta: buildMenuMeta({
              rawResponses: menuContentResult.rawResponses,
              rewriteModel,
              stats: menuContentResult.stats,
              validJson: menuContentResult.validJson,
              translationModel,
            }),
            menus: menuContentResult.menus,
            store_ref: storeRef,
          }

          const menuGroupsOutput: MenuGroupsOutput = {
            meta: buildMenuMeta({
              rawResponses: menuContentResult.rawResponses,
              rewriteModel,
              stats: menuContentResult.stats,
              validJson: menuContentResult.validJson,
              translationModel,
            }),
            menu_groups: menuContentResult.groups,
            store_ref: storeRef,
          }

          await Promise.all([
            writeJson(path.join(outDir, 'store_categories.ai.json'), storeOutput),
            writeJson(
              path.join(outDir, 'store_location_categories.ai.json'),
              storeLocationOutput,
            ),
            writeJson(path.join(outDir, 'menu_categories.ai.json'), menuOutput),
            writeJson(path.join(outDir, 'menus.ai.json'), menusOutput),
            writeJson(path.join(outDir, 'menu_groups.ai.json'), menuGroupsOutput),
            writeJson(path.join(outDir, 'menus.meta.json'), menusOutput.meta),
            writeJson(
              path.join(outDir, 'categorization.meta.json'),
              {
                generated_at: new Date().toISOString(),
                location_candidate_count: locationCandidates.length,
                menu_candidate_count: menuCandidates.length,
                menu_content_valid_json: menuContentResult.validJson,
                raw_response: taxonomyResult.raw_response,
                valid_json: taxonomyResult.valid_json && menuContentResult.validJson,
                provider,
                seat_candidate_count: seatCandidates.length,
                store_candidate_count: storeCandidates.length,
              },
            ),
          ])

          processed += 1
          console.log('[categorization] store completed', {
            locationCategories: storeLocationOutput.categories.length,
            menuCategories: menuOutput.menu_categories.length,
            rewrittenFields: menuContentResult.stats.rewrittenFields,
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
