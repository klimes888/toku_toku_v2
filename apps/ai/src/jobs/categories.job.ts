import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { TranslationJobConfig } from '@repo/ai'
import type { SupportedLocale } from '@repo/types'

import { drink_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/drink_categories'
import { food_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/food_categories'
import { seat_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/seat_categories'
import { store_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/store_categories'
import type { CategoryItem } from '../../../server/src/app/(payload)/admin/seed/data/categories'
import type { CategoryRecord, CategoryUpdateInput } from '../types/category.types'

const targetLocales: SupportedLocale[] = ['ja', 'ko']
const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const CATEGORY_OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/tran_categories')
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

function isBlank(value: string | undefined): boolean {
  return !value || value.trim().length === 0
}

function buildTaskId(categoryId: string, field: string): string {
  return `categories:${categoryId}:${field}`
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

async function writeCategoryOutput(args: {
  item: CategoryRecord
  outputRoot: string
  update: CategoryUpdateInput
}) {
  const { item, outputRoot, update } = args
  const outputPath = path.join(outputRoot, `${item.slug}.ai.json`)
  const payload = {
    descript: update.descript ?? item.descript ?? {},
    full_path: item.full_path ?? null,
    id: item.id,
    meta: {
      generated_at: new Date().toISOString(),
      source: 'categories',
    },
    parent: item.parent ?? null,
    slug: item.slug,
    title: update.title ?? item.title ?? {},
  }

  await mkdir(path.dirname(outputPath), { recursive: true })
  await writeFile(outputPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
}

export function createCategoriesTranslationJob(): TranslationJobConfig<
  CategoryRecord,
  CategoryUpdateInput
> {
  const outputRoot = path.join(CATEGORY_OUTPUT_ROOT, formatTimestamp(new Date()))

  return {
    async fetchBatch(args) {
      const limit = Math.max(1, args.limit ?? 100)
      const offset = Math.max(0, args.offset ?? 0)

      return CATEGORY_SOURCE_ITEMS.slice(offset, offset + limit).map(
        toCategoryRecord,
      )
    },
    getDocumentId(item) {
      return item.id
    },
    getLogLabel(item) {
      return item.slug
    },
    jobName: 'categories',
    buildTasks(item) {
      const tasks = []

      const titleEn = item.title?.en?.trim()
      if (titleEn) {
        tasks.push({
          documentId: item.id,
          field: 'title',
          kind: 'label' as const,
          promptProfile: 'taxonomy-label' as const,
          sourceLocale: 'en' as const,
          sourceText: titleEn,
          targetLocales,
          taskId: buildTaskId(item.id, 'title'),
          context: buildCategoryContext(item),
        })
      }

      const descriptEn = item.descript?.en?.trim()
      if (descriptEn) {
        tasks.push({
          documentId: item.id,
          field: 'descript',
          kind: 'description' as const,
          promptProfile: 'plain-description' as const,
          sourceLocale: 'en' as const,
          sourceText: descriptEn,
          targetLocales,
          taskId: buildTaskId(item.id, 'descript'),
          context: buildCategoryContext(item),
        })
      }

      return tasks
    },
    mergeResults(item, results) {
      if (results.length === 0) {
        return null
      }

      const update: CategoryUpdateInput = {
        id: item.id,
      }

      for (const result of results) {
        if (result.field === 'title') {
          update.title = {
            ...(item.title ?? {}),
            ...result.translations,
          }
        }

        if (result.field === 'descript') {
          update.descript = {
            ...(item.descript ?? {}),
            ...result.translations,
          }
        }
      }

      return update
    },
    async persist(update, item) {
      await writeCategoryOutput({ item, outputRoot, update })
    },
    shouldSkip(item, context) {
      if (context.options.force) {
        return false
      }

      return isBlank(item.title?.en) && isBlank(item.descript?.en)
    },
  }
}
