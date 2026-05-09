import fs from 'node:fs'
import path from 'node:path'

import type { Payload, PayloadRequest } from 'payload'

import type { CategoryName } from './data/categories'
import type { LocationCategoryItem } from './data/LocationCategories'
import { buildLocationCategories } from './data/LocationCategories'

const LOCATION_CATEGORY_COLLECTION = 'location-categories'

const EMPTY_CATEGORY_DESCRIPTION: CategoryName = {
  en: '',
  ja: '',
  ko: '',
}

type ExistingLocationCategoryDoc = {
  id: number | string
  slug: string
}

function loadLocationCategorySource() {
  const filePath = path.join(
    process.cwd(),
    'src',
    'app',
    '(payload)',
    'admin',
    'seed',
    'data',
    'LocationCategories',
    'location.categories.list.md',
  )

  return fs.readFileSync(filePath, 'utf-8')
}

function toLocationCategoryData(
  item: LocationCategoryItem,
  parentId: ExistingLocationCategoryDoc['id'] | null,
  tenantId: string,
) {
  return {
    title: item.name,
    descript: EMPTY_CATEGORY_DESCRIPTION,
    slug: item.slug,
    full_path: item.full_path,
    parent: parentId ? Number(parentId) : null,
    order: item.order,
    is_active: item.is_active,
    icon: item.icon ?? '',
    tenant_id: tenantId,
  }
}

export const seedLocationCategories = async ({
  payload,
  req,
}: {
  payload: Payload
  req: PayloadRequest
}) => {
  const source = loadLocationCategorySource()
  const tenantId =
    req.user &&
    typeof req.user === 'object' &&
    'tenant_id' in req.user &&
    typeof req.user.tenant_id === 'string'
      ? req.user.tenant_id
      : 'system'
  const items = buildLocationCategories(source).sort((left, right) => {
    if (left.depth !== right.depth) {
      return left.depth - right.depth
    }

    return left.order - right.order
  })

  const existingLocationCategories = await payload.find({
    collection: LOCATION_CATEGORY_COLLECTION,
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

  const existingBySlug = new Map<string, ExistingLocationCategoryDoc>(
    existingLocationCategories.docs
      .map((doc) => ({
        id: String(doc.id),
        slug: String(doc.slug),
      }))
      .map((doc) => [doc.slug, doc]),
  )
  const idBySlug = new Map<string, ExistingLocationCategoryDoc['id']>(
    Array.from(existingBySlug.values()).map((doc) => [doc.slug, doc.id]),
  )

  let created = 0
  let updated = 0

  for (const item of items) {
    const parentId = item.parent ? (idBySlug.get(item.parent) ?? null) : null

    if (item.parent && !parentId) {
      throw new Error(`Missing parent location category for slug: ${item.slug}`)
    }

    const data = toLocationCategoryData(item, parentId, tenantId)
    const existing = existingBySlug.get(item.slug)

    if (existing) {
      await payload.update({
        collection: LOCATION_CATEGORY_COLLECTION,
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
      collection: LOCATION_CATEGORY_COLLECTION,
      data,
      draft: false,
      depth: 0,
      overrideAccess: true,
      req,
    })

    const createdCategory: ExistingLocationCategoryDoc = {
      id: String(createdDoc.id),
      slug: item.slug,
    }

    existingBySlug.set(item.slug, createdCategory)
    idBySlug.set(item.slug, createdCategory.id)
    created += 1
  }

  payload.logger.info({
    collection: LOCATION_CATEGORY_COLLECTION,
    created,
    total: items.length,
    updated,
  })

  return {
    collection: LOCATION_CATEGORY_COLLECTION,
    created,
    total: items.length,
    updated,
  }
}
