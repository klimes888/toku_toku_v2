import type { Payload, PayloadRequest } from 'payload'

import type { CategoryItem, CategoryName } from './data/categories'
import { bestFor_category } from './data/categories/bestfor_categories'
import { drink_category } from './data/categories/drink_categories'
import { feature_category } from './data/categories/feature_categories'
import { food_category } from './data/categories/food_categories'
import { seat_category } from './data/categories/seat_categories'
import { service_category } from './data/categories/service_categories'
import { store_category } from './data/categories/store_categories'
import { vive_category } from './data/categories/vive_categories'

const CATEGORY_COLLECTION = 'categories'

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
  ...vive_category.vibe,
  ...feature_category.feature,
  ...bestFor_category.bestfor,
  ...service_category.service,
]

type ExistingCategoryDoc = {
  id: number | string
  slug: string
}

function toCategoryData(
  item: CategoryItem,
  parentId: ExistingCategoryDoc['id'] | null,
) {
  return {
    title: item.name,
    descript: EMPTY_CATEGORY_DESCRIPTION,
    slug: item.slug,
    parent: parentId ? Number(parentId): null,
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
    existingCategories.docs.map((doc) => ({
      id: String(doc.id),
      slug: String(doc.slug),
    })).map((doc) => [doc.slug, doc]),
  )
  const idBySlug = new Map<string, ExistingCategoryDoc['id']>(
    Array.from(existingBySlug.values()).map((doc) => [doc.slug, doc.id]),
  )

  let created = 0
  let updated = 0

  for (const item of items) {
    const parentId = item.parent ? idBySlug.get(item.parent) ?? null : null

    if (item.parent && !parentId) {
      throw new Error(`Missing parent category for slug: ${item.slug}`)
    }

    const data = toCategoryData(item, parentId)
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
