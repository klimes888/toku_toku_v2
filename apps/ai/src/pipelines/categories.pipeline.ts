import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { LLMProvider, TranslationRunOptions } from '@repo/ai'
import { createLLMClient } from '../clients/create-llm-client'
import { resolveRange } from '../config/ai.config'
import ENV from '../config/env'
import { TranslationService } from '@repo/ai'
import type { LocalizedText } from '@repo/types'
import { chunkArray } from '../utils/batch'
import { drink_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/drink_categories'
import { food_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/food_categories'
import { seat_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/seat_categories'
import { store_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/store_categories'
import type { CategoryItem } from '../../../server/src/app/(payload)/admin/seed/data/categories'

type CategoryRecord = {
  descript: LocalizedText
  full_path: string | null
  id: string
  parent: string | null
  slug: string
  title: LocalizedText
}

type CategoryUpdateInput = {
  descript?: LocalizedText
  title?: LocalizedText
}

type CategoriesSummary = {
  failed: number
  outputRoot: string
  processed: number
  skipped: number
}

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const CATEGORY_OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/tran_categories')
const targetLocales: Array<'ja' | 'ko'> = ['ja', 'ko']
const CATEGORY_SOURCE_ITEMS: CategoryItem[] = [
  ...food_category.food,
  ...drink_category.drink,
  ...store_category.store,
  ...seat_category.seat,
].sort((left, right) => {
  if (left.order !== right.order) {
    return left.order - right.order
  }

  return left.slug.localeCompare(right.slug)
})

function asText(value: string | undefined | null) {
  const text = value?.trim()
  return text ? text : ''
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

function buildCategoryContext(item: CategoryRecord): string[] {
  const segments =
    item.full_path
      ?.split('/')
      .map((segment) => segment.trim())
      .filter((segment) => segment.length > 0) ?? []

  const parentSegments = segments.slice(0, -1)
  const currentSegment = segments.at(-1)

  return [
    `slug: ${item.slug}`,
    item.full_path ? `full_path: ${item.full_path}` : null,
    segments.length > 0 ? `path_segments: ${segments.join(' > ')}` : null,
    parentSegments.length > 0
      ? `parent_path: ${parentSegments.join(' > ')}`
      : null,
    currentSegment ? `current_segment: ${currentSegment}` : null,
  ].filter((value): value is string => Boolean(value))
}

function toCategoryRecord(item: CategoryItem): CategoryRecord {
  return {
    descript: {
      en: '',
      ja: '',
      ko: '',
    },
    full_path: item.path,
    id: item.slug,
    parent: item.parent,
    slug: item.slug,
    title: item.name,
  }
}

async function writeJson(filePath: string, payload: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
}

function mergeLocalizedValue(
  base: LocalizedText | undefined,
  next: LocalizedText | undefined,
): LocalizedText {
  return {
    en: asText(base?.en),
    ja: asText(base?.ja),
    ko: asText(base?.ko),
    ...(next?.en ? { en: next.en } : {}),
    ...(next?.ja ? { ja: next.ja } : {}),
    ...(next?.ko ? { ko: next.ko } : {}),
  }
}

function buildCategoryOutput(args: {
  item: CategoryRecord
  update: CategoryUpdateInput
}) {
  return {
    descript: args.update.descript ?? args.item.descript ?? {},
    full_path: args.item.full_path ?? null,
    id: args.item.id,
    meta: {
      generated_at: new Date().toISOString(),
      source: 'categories',
    },
    parent: args.item.parent ?? null,
    slug: args.item.slug,
    title: args.update.title ?? args.item.title ?? {},
  }
}

function isBlank(value: string | undefined): boolean {
  return !value || value.trim().length === 0
}

async function mapWithConcurrency<TInput, TOutput>(
  items: TInput[],
  concurrency: number,
  worker: (item: TInput) => Promise<TOutput>,
): Promise<TOutput[]> {
  if (items.length === 0) {
    return []
  }

  const results = new Array<TOutput>(items.length)
  let nextIndex = 0

  async function runOne() {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex
      nextIndex += 1
      results[currentIndex] = await worker(items[currentIndex] as TInput)
    }
  }

  const size = Math.max(1, Math.min(concurrency, items.length))
  await Promise.all(Array.from({ length: size }, () => runOne()))

  return results
}

async function translateFieldBatch(args: {
  concurrency: number
  items: Array<{
    context: string[]
    id: string
    sourceText: string
  }>
  kind: 'label' | 'description'
  promptProfile: 'taxonomy-label' | 'plain-description'
  service: TranslationService
  requestBatchSize: number
  targetLocales: Array<'ja' | 'ko'>
}): Promise<Map<string, LocalizedText>> {
  const chunks = chunkArray(args.items, Math.max(1, args.requestBatchSize))
  const results = await mapWithConcurrency(chunks, args.concurrency, async (chunk) => {
    const batch = chunk.map((item) => ({
      context: item.context,
      id: item.id,
      kind: args.kind,
      promptProfile: args.promptProfile,
      sourceLocale: 'en' as const,
      sourceText: item.sourceText,
      targetLocales: args.targetLocales,
    }))
    const translated = await args.service.translateTextBatch({ items: batch })
    return new Map(translated.map((item) => [item.id, item.translations] as const))
  })

  const map = new Map<string, LocalizedText>()
  for (const chunkMap of results) {
    for (const [id, translations] of chunkMap.entries()) {
      map.set(id, translations)
    }
  }

  return map
}

export async function runCategoriesPipeline(
  options: TranslationRunOptions = {},
): Promise<CategoriesSummary> {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const model = provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL
  const requestBatchSize = Math.max(
    1,
    options.requestBatchSize ?? ENV.CATEGORY_TRANSLATION_REQUEST_BATCH_SIZE,
  )
  const batchSize = Math.max(
    1,
    options.batchSize ?? Math.max(ENV.BATCH_SIZE, requestBatchSize),
  )
  const concurrency = Math.max(1, options.concurrency ?? 4)
  const { start, end } = resolveRange({
    end: options.end,
    start: options.start,
  })
  const outputRoot = path.join(CATEGORY_OUTPUT_ROOT, formatTimestamp(new Date()))
  const selectedItems = CATEGORY_SOURCE_ITEMS.slice(start - 1, end)
  const batches = chunkArray(selectedItems, batchSize)

  console.log('[categories] worker started', {
    batchSize,
    concurrency,
    dryRun: options.dryRun === true,
    end: end ?? 0,
    force: options.force === true,
    model,
    provider,
    requestBatchSize,
    start,
  })

  const aiClient = createLLMClient(provider as LLMProvider)
  const service = new TranslationService({
    client: aiClient,
    model,
  })

  let failed = 0
  let processed = 0
  let skipped = 0

  for (const [batchIndex, batch] of batches.entries()) {
    console.log('[categories] batch started', {
      batch: batchIndex + 1,
      batchSize,
      items: batch.length,
      totalBatches: batches.length,
    })

    const before = { failed, processed, skipped }
    const records = batch.map(toCategoryRecord)

    const translatedTitleItems = records
      .filter((item) => !isBlank(item.title.en))
      .map((item) => ({
        context: buildCategoryContext(item),
        id: item.id,
        sourceText: asText(item.title.en),
      }))

    const translatedDescriptItems = records
      .filter((item) => !isBlank(item.descript.en))
      .map((item) => ({
        context: buildCategoryContext(item),
        id: item.id,
        sourceText: asText(item.descript.en),
      }))

    if (translatedTitleItems.length === 0 && translatedDescriptItems.length === 0) {
      skipped += records.length
      console.log('[categories] batch skipped', {
        batch: batchIndex + 1,
        reason: 'no translatable fields',
      })
      continue
    }

    const [titleMaps, descriptMaps] = await Promise.all([
      translateFieldBatch({
        concurrency,
        items: translatedTitleItems,
        kind: 'label',
        promptProfile: 'taxonomy-label',
        requestBatchSize,
        service,
        targetLocales,
      }),
      translateFieldBatch({
        concurrency,
        items: translatedDescriptItems,
        kind: 'description',
        promptProfile: 'plain-description',
        requestBatchSize,
        service,
        targetLocales,
      }),
    ])

    const titleById = new Map<string, LocalizedText>()
    const descriptById = new Map<string, LocalizedText>()
    for (const [id, value] of titleMaps.entries()) titleById.set(id, value)
    for (const [id, value] of descriptMaps.entries()) descriptById.set(id, value)

    for (const item of records) {
      const hasTitle = !isBlank(item.title.en)
      const hasDescript = !isBlank(item.descript.en)
      const title = hasTitle
        ? mergeLocalizedValue(item.title, titleById.get(item.id))
        : item.title
      const descript = hasDescript
        ? mergeLocalizedValue(item.descript, descriptById.get(item.id))
        : item.descript

      if (!hasTitle && !hasDescript) {
        skipped += 1
        continue
      }

      const update: CategoryUpdateInput = {
        descript,
        title,
      }

      if (!options.dryRun) {
        await writeJson(
          path.join(outputRoot, `${item.slug}.ai.json`),
          buildCategoryOutput({ item, update }),
        )
      }

      processed += 1
      console.log('[categories] item completed', {
        item: item.slug,
        title: hasTitle,
        descript: hasDescript,
      })
    }

    console.log('[categories] batch completed', {
      batch: batchIndex + 1,
      failed: failed - before.failed,
      processed: processed - before.processed,
      skipped: skipped - before.skipped,
      totalBatches: batches.length,
    })
  }

  const summary: CategoriesSummary = {
    failed,
    outputRoot,
    processed,
    skipped,
  }

  console.log('[categories] worker finished', summary)

  return summary
}
