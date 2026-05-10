import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Payload, PayloadRequest } from 'payload'

import type { CategoryItem, CategoryName } from './data/categories'
import { drink_category } from './data/categories/drink_categories'
import { food_category } from './data/categories/food_categories'
import { seat_category } from './data/categories/seat_categories'
import { store_category } from './data/categories/store_categories'

const CATEGORY_COLLECTION = 'categories'
const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const TRANSLATED_CATEGORIES_ROOT = path.resolve(
  dirname,
  '../../../../../../ai/outputs/tran_categories',
)

const EMPTY_CATEGORY_DESCRIPTION: CategoryName = {
  en: '',
  ja: '',
  ko: '',
}

const CATEGORY_SEED_ITEMS: CategoryItem[] = [
  ...food_category.food,
  ...drink_category.drink,
  ...store_category.store,
  ...seat_category.seat,
]

type ExistingCategoryDoc = {
  id: number | string
  slug: string
}

type CategoryTranslationOutput = {
  descript?: Partial<CategoryName> | null
  slug?: string
  title?: Partial<CategoryName> | null
}

function toCategoryData(
  item: CategoryItem,
  parentId: ExistingCategoryDoc['id'] | null,
  translated?: CategoryTranslationOutput | null,
) {
  return {
    title: mergeCategoryName(item.name, translated?.title),
    descript: mergeCategoryName(
      EMPTY_CATEGORY_DESCRIPTION,
      translated?.descript,
    ),
    slug: item.slug,
    full_path: item.path,
    parent: parentId ? Number(parentId) : null,
    order: item.order,
    is_active: item.is_active,
    icon: item.icon ?? '',
  }
}

export const seedCategories = async ({
  payload,
  req,
}: {
  payload: Payload
  req: PayloadRequest
}) => {
  const items = [...CATEGORY_SEED_ITEMS].sort((left, right) => {
    if (left.depth !== right.depth) {
      return left.depth - right.depth
    }

    return left.order - right.order
  })

  const existingCategories = await payload.find({
    collection: CATEGORY_COLLECTION,
    depth: 0,
    limit: items.length || 1,
    overrideAccess: true,
    pagination: false,
    where: {
      slug: {
        in: items.map((item) => item.slug),
      },
    },
  })

  const existingBySlug = new Map<string, ExistingCategoryDoc>(
    existingCategories.docs
      .map((doc) => ({
        id: String(doc.id),
        slug: String(doc.slug),
      }))
      .map((doc) => [doc.slug, doc]),
  )
  const idBySlug = new Map<string, ExistingCategoryDoc['id']>(
    Array.from(existingBySlug.values()).map((doc) => [doc.slug, doc.id]),
  )

  let created = 0
  let updated = 0

  for (const item of items) {
    const parentId = item.parent ? (idBySlug.get(item.parent) ?? null) : null

    if (item.parent && !parentId) {
      throw new Error(`Missing parent category for slug: ${item.slug}`)
    }

    const translated = await loadTranslatedCategory(item.slug)
    const data = toCategoryData(item, parentId, translated)
    const existing = existingBySlug.get(item.slug)

    if (existing) {
      await payload.update({
        collection: CATEGORY_COLLECTION,
        id: existing.id,
        data,
        depth: 0,
        overrideAccess: true,
        req,
      })

      updated += 1
      continue
    }

    const createdDoc = await payload.create({
      collection: CATEGORY_COLLECTION,
      data,
      depth: 0,
      overrideAccess: true,
      req,
    })

    const createdCategory: ExistingCategoryDoc = {
      id: String(createdDoc.id),
      slug: item.slug,
    }

    existingBySlug.set(item.slug, createdCategory)
    idBySlug.set(item.slug, createdCategory.id)
    created += 1
  }

  payload.logger.info({
    collection: CATEGORY_COLLECTION,
    created,
    total: items.length,
    updated,
  })

  return {
    collection: CATEGORY_COLLECTION,
    created,
    total: items.length,
    updated,
  }
}

async function loadTranslatedCategory(
  slug: string,
): Promise<CategoryTranslationOutput | null> {
  const translatedRoot = await resolveLatestDatedDirectory(
    TRANSLATED_CATEGORIES_ROOT,
  )
  const filePath = path.join(translatedRoot ?? TRANSLATED_CATEGORIES_ROOT, `${slug}.ai.json`)

  try {
    const raw = await readFile(filePath, 'utf-8')
    return JSON.parse(raw) as CategoryTranslationOutput
  } catch (error) {
    if (isMissingFileError(error)) {
      return null
    }

    throw error
  }
}

function mergeCategoryName(
  base: CategoryName,
  translated?: Partial<CategoryName> | null,
): CategoryName {
  return {
    en: normalizeCategoryValue(translated?.en) ?? base.en,
    ja: normalizeCategoryValue(translated?.ja) ?? base.ja,
    ko: normalizeCategoryValue(translated?.ko) ?? base.ko,
  }
}

function normalizeCategoryValue(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const normalized = value.trim()
  return normalized ? normalized : null
}

function isMissingFileError(error: unknown): error is NodeJS.ErrnoException {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === 'ENOENT',
  )
}

async function resolveLatestDatedDirectory(
  rootDir: string,
): Promise<string | null> {
  try {
    const entries = await readdir(rootDir, { withFileTypes: true })
    const datedDirs = entries
      .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort()

    if (datedDirs.length === 0) {
      return null
    }

    const latestDir = datedDirs[datedDirs.length - 1]
    return latestDir ? path.join(rootDir, latestDir) : null
  } catch {
    return null
  }
}
