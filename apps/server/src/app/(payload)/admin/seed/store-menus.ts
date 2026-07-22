import { createHash } from 'node:crypto'
import { copyFile, mkdir, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { Payload, PayloadRequest } from 'payload'
import {
  loadMergedStoreSeedUnits,
} from '@/lib/importers/stores'
import { resolveCrawlingSeedSource, type CrawlingSeedSource, shouldUseBundledInputs } from './source'
import type {
  DataizationMenuImagesPayload,
  LocalizedTextSeed,
  MergedStoreSeedGroup,
  MergedStoreSeedMenu,
  MergedStoreSeedUnit,
} from '@/lib/importers/stores'
import type { Image, Menu, MenuGroup, Store } from '../../../../payload-types'

const STORES_COLLECTION = 'stores'
const MENU_GROUPS_COLLECTION = 'menu-groups'
const MENUS_COLLECTION = 'menus'
const IMAGES_COLLECTION = 'images'

type ExistingStoreDoc = Pick<Store, 'id' | 'tabelog_store_id' | 'tenant_id'>
type ExistingMenuGroupDoc = Pick<MenuGroup, 'id' | 'slug'>
type ExistingMenuDoc = Pick<
  Menu,
  'id' | 'group' | 'order' | 'price_text' | 'slug' | 'thumbnail' | 'title' | 'type'
>
type ExistingImageDoc = Pick<Image, 'id' | 'source' | 'url'>
type ExistingCategoryDoc = { id: number | string; slug?: string | null }

type MenuGroupUpsertResult = {
  created: number
  groupIdByKey: Map<string, number>
  groupIds: number[]
  updated: number
}

type MenuUpsertResult = {
  created: number
  imageCreated: number
  imageUpdated: number
  menuIds: number[]
  updated: number
}

export const seedStoreMenus = async ({
  payload,
  req,
  source,
}: {
  payload: Payload
  req: PayloadRequest
  source?: CrawlingSeedSource
}) => {
  const resolvedSource = resolveCrawlingSeedSource({ req, value: source })
  const units = await loadMergedStoreSeedUnits({
    useBundledInputs: shouldUseBundledInputs(resolvedSource),
  })
  const storeMap = await loadExistingStores(payload, units)
  const categoryMap = await loadCategoryMap(payload, units)

  let created = 0
  let updated = 0
  let imageCreated = 0
  let imageUpdated = 0
  let skipped = 0

  for (const unit of units) {
    const tabelogStoreId = normalizeText(unit.storeRef.tabelog_store_id)
    const storeDoc = tabelogStoreId ? storeMap.get(tabelogStoreId) : null

    if (!storeDoc) {
      skipped += 1
      payload.logger.warn({
        message: 'Skipping menu seed because store was not found',
        storeDirName: unit.storeDirName,
        tabelog_store_id: tabelogStoreId,
      })
      continue
    }

    const groupResult = await upsertMenuGroupsForStore({
      groups: unit.menuGroups,
      payload,
      req,
      storeId: storeDoc.id,
    })
    const menuResult = await upsertMenusForStore({
      categoryMap,
      groupIdByKey: groupResult.groupIdByKey,
      menuImagesByMenuKey: unit.menuImagesByMenuKey,
      menus: unit.menus,
      payload,
      req,
      storeId: storeDoc.id,
      tenantId: storeDoc.tenant_id,
    })

    await payload.update({
      collection: STORES_COLLECTION,
      id: storeDoc.id,
      data: {
        ['menu-groups']: groupResult.groupIds,
        menus: menuResult.menuIds,
      } as any,
      depth: 0,
      overrideAccess: true,
      req,
    })

    created += groupResult.created + menuResult.created
    updated += groupResult.updated + menuResult.updated
    imageCreated += menuResult.imageCreated
    imageUpdated += menuResult.imageUpdated
  }

  payload.logger.info({
    collection: MENUS_COLLECTION,
    created,
    imageCreated,
    imageUpdated,
    skipped,
    stores: units.length,
    updated,
  })

  return {
    collection: MENUS_COLLECTION,
    created,
    imageCreated,
    imageUpdated,
    skipped,
    stores: units.length,
    updated,
  }
}

async function loadExistingStores(
  payload: Payload,
  units: MergedStoreSeedUnit[],
): Promise<Map<string, ExistingStoreDoc>> {
  const tabelogStoreIds = units
    .map((unit) => normalizeText(unit.storeRef.tabelog_store_id))
    .filter((value): value is string => Boolean(value))

  if (tabelogStoreIds.length === 0) {
    return new Map()
  }

  const docs = await payload.find({
    collection: STORES_COLLECTION,
    depth: 0,
    limit: tabelogStoreIds.length,
    overrideAccess: true,
    pagination: false,
    where: {
      tabelog_store_id: {
        in: tabelogStoreIds,
      },
    },
  })

  return new Map(
    docs.docs
      .map((doc) => ({
        id: toNumberId(doc.id),
        tabelog_store_id: normalizeText(doc.tabelog_store_id),
        tenant_id: normalizeText(doc.tenant_id) ?? '',
      }))
      .filter(
        (doc): doc is ExistingStoreDoc & { tabelog_store_id: string } =>
          doc.id != null && Boolean(doc.tabelog_store_id),
      )
      .map((doc) => [doc.tabelog_store_id, doc]),
  )
}

async function loadCategoryMap(
  payload: Payload,
  units: MergedStoreSeedUnit[],
): Promise<Map<string, number>> {
  const slugs = Array.from(
    new Set(
      units.flatMap((unit) => unit.menus.flatMap((menu) => menu.categorySlugs)),
    ),
  )

  if (slugs.length === 0) {
    return new Map()
  }

  const result = await payload.find({
    collection: 'categories',
    depth: 0,
    limit: slugs.length,
    overrideAccess: true,
    pagination: false,
    where: {
      slug: {
        in: slugs,
      },
    },
  })

  return new Map(
    result.docs
      .map((doc) => ({
        id: toNumberId(doc.id),
        slug: normalizeText((doc as ExistingCategoryDoc).slug),
      }))
      .filter(
        (doc): doc is { id: number; slug: string } =>
          doc.id != null && Boolean(doc.slug),
      )
      .map((doc) => [doc.slug, doc.id]),
  )
}

async function upsertMenuGroupsForStore({
  groups,
  payload,
  req,
  storeId,
}: {
  groups: MergedStoreSeedGroup[]
  payload: Payload
  req: PayloadRequest
  storeId: number
}): Promise<MenuGroupUpsertResult> {
  const existing = await payload.find({
    collection: MENU_GROUPS_COLLECTION,
    depth: 0,
    limit: Math.max(groups.length * 2, 10),
    overrideAccess: true,
    pagination: false,
    where: {
      store: {
        equals: storeId,
      },
    },
  })

  const existingBySlug = new Map<string, ExistingMenuGroupDoc>(
    existing.docs
      .map((doc) => ({
        id: doc.id,
        slug: normalizeText(doc.slug),
      }))
      .filter((doc): doc is ExistingMenuGroupDoc & { slug: string } =>
        Boolean(doc.slug),
      )
      .map((doc) => [doc.slug, doc]),
  )

  const groupIdByKey = new Map<string, number>()
  const groupIds: number[] = []
  let created = 0
  let updated = 0

  for (const group of groups) {
    const localizedName = ensureLocalizedText(group.name)
    const data = {
      description: ensureLocalizedText(group.description),
      name: localizedName,
      order: group.order,
      present_title: buildPresentTitle(localizedName, group.key),
      slug: group.slug,
      store: storeId,
    }

    const existingDoc = existingBySlug.get(group.slug)
    const persisted = (
      existingDoc
        ? await payload.update({
            collection: MENU_GROUPS_COLLECTION,
            id: existingDoc.id,
            data,
            depth: 0,
            overrideAccess: true,
            req,
          })
        : await payload.create({
            collection: MENU_GROUPS_COLLECTION,
            data,
            draft: false,
            depth: 0,
            overrideAccess: true,
            req,
          })
    ) as MenuGroup

    if (existingDoc) {
      updated += 1
    } else {
      created += 1
    }

    const persistedId = toNumberId(persisted.id)
    if (persistedId == null) {
      throw new Error(`Invalid menu group id for slug: ${group.slug}`)
    }

    groupIdByKey.set(group.key, persistedId)
    groupIds.push(persistedId)
  }

  return {
    created,
    groupIdByKey,
    groupIds,
    updated,
  }
}

async function upsertMenusForStore({
  categoryMap,
  groupIdByKey,
  menuImagesByMenuKey,
  menus,
  payload,
  req,
  storeId,
  tenantId,
}: {
  categoryMap: Map<string, number>
  groupIdByKey: Map<string, number>
  menuImagesByMenuKey: Map<string, DataizationMenuImagesPayload['menu_images']>
  menus: MergedStoreSeedMenu[]
  payload: Payload
  req: PayloadRequest
  storeId: number
  tenantId: string
}): Promise<MenuUpsertResult> {
  const existing = await payload.find({
    collection: MENUS_COLLECTION,
    depth: 0,
    limit: Math.max(menus.length * 2, 10),
    overrideAccess: true,
    pagination: false,
    where: {
      store: {
        equals: storeId,
      },
    },
  })

  const existingBuckets = new Map<string, ExistingMenuDoc[]>()
  const existingBySourceKey = new Map<string, ExistingMenuDoc[]>()
  for (const doc of existing.docs) {
    const existingDoc = doc as ExistingMenuDoc
    const sourceKey = extractMenuSourceKeyFromSlug(existingDoc.slug)
    if (sourceKey) {
      existingBySourceKey.set(sourceKey, [
        ...(existingBySourceKey.get(sourceKey) ?? []),
        existingDoc,
      ])
    }
    const key = buildMenuMatchKey({
      groupId: getRelationshipID(existingDoc.group),
      order: existingDoc.order ?? null,
      priceText: normalizeText(existingDoc.price_text),
      title: getLocalizedJaText(existingDoc.title),
      type: normalizeMenuType(existingDoc.type),
    })
    existingBuckets.set(key, [...(existingBuckets.get(key) ?? []), existingDoc])
  }

  let created = 0
  let updated = 0
  let imageCreated = 0
  let imageUpdated = 0
  const menuIds: number[] = []

  for (const menu of menus) {
    const groupId = menu.groupKey
      ? (groupIdByKey.get(menu.groupKey) ?? null)
      : null
    const categoryIds = menu.categorySlugs
      .map((slug) => categoryMap.get(slug))
      .filter((id): id is number => id != null)
    const existingBySlug = shiftExistingMenu(
      existingBySourceKey,
      menu.key,
    )
    const existingDoc =
      existingBySlug ??
      shiftExistingMenu(
        existingBuckets,
        buildMenuMatchKey({
          groupId,
          order: menu.order,
          priceText: normalizeText(menu.priceText),
          title: getLocalizedJaText(menu.title),
          type: normalizeMenuType(menu.type),
        }),
      )
    const slug = existingDoc?.slug ?? buildMenuSlug(menu)
    const localizedTitle = ensureLocalizedText(menu.title)
    const data = {
      currency: normalizeText(menu.currency) ?? 'JPY',
      categories: categoryIds,
      description: ensureLocalizedText(menu.description),
      group: groupId,
      is_signature: Boolean(menu.isSignature),
      order: menu.order,
      present_title: buildPresentTitle(localizedTitle, menu.key),
      price_amount: menu.priceAmount ?? null,
      price_note: normalizeText(menu.priceNote),
      price_text: normalizeText(menu.priceText),
      slug,
      store: storeId,
      title: localizedTitle,
      type: normalizeMenuType(menu.type),
    }
    const persisted = existingDoc
      ? ((await payload.update({
          collection: MENUS_COLLECTION,
          id: existingDoc.id,
          data,
          depth: 0,
          overrideAccess: true,
          req,
        })) as Menu)
      : ((await payload.create({
          collection: MENUS_COLLECTION,
          data,
          depth: 0,
          draft: false,
          overrideAccess: true,
          req,
        })) as Menu)

    if (existingDoc) {
      updated += 1
    } else {
      created += 1
    }

    menuIds.push(
      toRequiredNumberId(
        persisted.id,
        `menu:${getLocalizedJaText(menu.title) ?? menu.key}`,
      ),
    )

    const imageResult = await upsertMenuImages({
      images: menuImagesByMenuKey.get(menu.key) ?? [],
      menu,
      menuId: toRequiredNumberId(
        persisted.id,
        `menu:${getLocalizedJaText(menu.title) ?? menu.key}`,
      ),
      payload,
      req,
      tenantId,
    })

    imageCreated += imageResult.created
    imageUpdated += imageResult.updated

    const currentThumbnailIds = getRelationshipIDs(
      existingDoc?.thumbnail ?? persisted.thumbnail,
    )
    const nextThumbnailIds = imageResult.imageIds

    if (!areRelationshipIdArraysEqual(nextThumbnailIds, currentThumbnailIds)) {
      await payload.update({
        collection: MENUS_COLLECTION,
        id: toRequiredNumberId(
          persisted.id,
          `menu:${getLocalizedJaText(menu.title) ?? menu.key}`,
        ),
        data: {
          thumbnail: nextThumbnailIds,
        },
        depth: 0,
        overrideAccess: true,
        req,
      })
    }
  }

  return {
    created,
    imageCreated,
    imageUpdated,
    menuIds,
    updated,
  }
}

async function upsertMenuImages({
  images,
  menu,
  menuId,
  payload,
  req,
  tenantId,
}: {
  images: DataizationMenuImagesPayload['menu_images']
  menu: MergedStoreSeedMenu
  menuId: number
  payload: Payload
  req: PayloadRequest
  tenantId: string
}): Promise<{
  created: number
  imageIds: number[]
  primaryImageId: number | null
  updated: number
}> {
  if (images.length === 0) {
    return {
      created: 0,
      imageIds: [],
      primaryImageId: null,
      updated: 0,
    }
  }

  const sources = images.map((image) => image.source)
  const existing = await payload.find({
    collection: IMAGES_COLLECTION,
    depth: 0,
    limit: Math.max(sources.length * 2, 10),
    overrideAccess: true,
    pagination: false,
    where: {
      source: {
        in: sources,
      },
    },
  })

  const existingBySource = new Map<string, ExistingImageDoc>(
    existing.docs.reduce<Array<[string, ExistingImageDoc]>>((acc, doc) => {
      const source = normalizeText(doc.source)
      if (!source) {
        return acc
      }

      acc.push([
        source,
        {
          id: doc.id,
          source,
          url: normalizeText(doc.url),
        },
      ])
      return acc
    }, []),
  )

  let created = 0
  const imageIds: number[] = []
  let updated = 0
  let primaryImageId: number | null = null

  for (const image of images) {
    const imageType = 'menu' as const
    const data = {
      caption: ensureLocalizedText(image.caption ?? menu.title),
      is_tumbnail: Boolean(image.is_tumbnail),
      order: image.order,
      prefix: buildImagePrefix({
        relationTo: 'menus',
        type: imageType,
      }),
      source: image.source,
      source_type: 'crawler' as const,
      tenant_id: tenantId,
      target: {
        relationTo: 'menus' as const,
        value: menuId,
      },
      type: imageType,
    }
    const existingDoc = existingBySource.get(image.source)
    const uploadFilePath = await createUniqueSeedUploadFilePath(image)

    try {
      const persisted = (
        existingDoc
          ? await payload.update({
              collection: IMAGES_COLLECTION,
              data,
              depth: 0,
              filePath: uploadFilePath,
              id: existingDoc.id,
              overrideAccess: true,
              overwriteExistingFiles: true,
              req,
            })
          : await payload.create({
              collection: IMAGES_COLLECTION,
              data,
              draft: false,
              depth: 0,
              filePath: uploadFilePath,
              overrideAccess: true,
              overwriteExistingFiles: true,
              req,
            })
      ) as Image

      if (existingDoc) {
        updated += 1
      } else {
        created += 1
      }

      const persistedId = toRequiredNumberId(
        persisted.id,
        `image:${image.source}`,
      )
      imageIds.push(persistedId)

      if (image.is_tumbnail) {
        primaryImageId = persistedId
      }
    } finally {
      await cleanupPreparedUploadFile(uploadFilePath)
    }
  }

  return {
    created,
    imageIds,
    primaryImageId,
    updated,
  }
}

async function createUniqueSeedUploadFilePath(
  image: DataizationMenuImagesPayload['menu_images'][number],
): Promise<string> {
  const extension = path.extname(image.file_name || image.file_path)
  const fileName = `${buildSeedImageFilename(image)}${extension}`
  const dirPath = path.join(tmpdir(), 'toku-toku-seed-images')
  const filePath = path.join(dirPath, fileName)

  await mkdir(dirPath, { recursive: true })
  await copyFile(image.file_path, filePath)

  return filePath
}

async function cleanupPreparedUploadFile(filePath: string): Promise<void> {
  try {
    await unlink(filePath)
  } catch {
    // Ignore temp cleanup failures after the upload has already completed.
  }
}

function buildSeedImageFilename(
  image: DataizationMenuImagesPayload['menu_images'][number],
) {
  return createHash('sha1').update(image.source).digest('hex')
}

function buildImagePrefix(args: { relationTo: string; type?: string | null }) {
  return [args.relationTo, normalizeText(args.type) ?? null]
    .filter((value): value is string => Boolean(value))
    .join('/')
}

function buildMenuSlug(menu: MergedStoreSeedMenu) {
  return `menu-${menu.key}`
}

function extractMenuSourceKeyFromSlug(slug?: string | null) {
  const normalized = normalizeText(slug)
  if (!normalized) return null
  if (normalized.startsWith('menu-')) {
    const sourceKey = normalized.slice('menu-'.length).trim()
    if (sourceKey) return sourceKey
  }
  const lastDash = normalized.lastIndexOf('-')
  if (lastDash < 0 || lastDash === normalized.length - 1) return null
  return normalized.slice(lastDash + 1)
}

function buildMenuMatchKey({
  groupId,
  order,
  priceText,
  title,
  type,
}: {
  groupId: number | null
  order: number | null
  priceText: string | null
  title: string | null
  type: 'food' | 'party' | 'drink' | 'info'
}): string {
  return [
    type,
    title ?? '',
    priceText ?? '',
    String(order ?? ''),
    String(groupId ?? ''),
  ].join('::')
}

function shiftExistingMenu(
  buckets: Map<string, ExistingMenuDoc[]>,
  key: string,
): ExistingMenuDoc | null {
  const bucket = buckets.get(key)
  if (!bucket || bucket.length === 0) {
    return null
  }

  const [current, ...rest] = bucket
  buckets.set(key, rest)
  return current ?? null
}

function ensureLocalizedText(value: LocalizedTextSeed | null | undefined): {
  en: string
  ja: string
  ko: string
} {
  return {
    en: normalizeText(value?.en) ?? '',
    ja: normalizeText(value?.ja) ?? '',
    ko: normalizeText(value?.ko) ?? '',
  }
}

function buildPresentTitle(
  value: { en: string; ja: string; ko: string },
  fallback: string,
): string {
  return value.en || value.ja || value.ko || fallback
}

function normalizeText(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const normalized = value.trim()
  return normalized ? normalized : null
}

function getLocalizedJaText(value: unknown): string | null {
  if (!value || typeof value !== 'object' || !('ja' in value)) {
    return null
  }

  return normalizeText(value.ja)
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-')
}

function getRelationshipID(value: unknown): number | null {
  if (typeof value === 'number') {
    return value
  }

  if (!value || typeof value !== 'object' || !('id' in value)) {
    return null
  }

  const id = value.id
  return typeof id === 'number' ? id : null
}

function getRelationshipIDs(value: unknown): number[] {
  if (!Array.isArray(value)) {
    const id = getRelationshipID(value)
    return id == null ? [] : [id]
  }

  return value
    .map((entry) => getRelationshipID(entry))
    .filter((id): id is number => id != null)
}

function areRelationshipIdArraysEqual(
  left: number[],
  right: number[],
): boolean {
  if (left.length !== right.length) {
    return false
  }

  return left.every((value, index) => String(value) === String(right[index]))
}

function normalizeMenuType(value: unknown): 'food' | 'party' | 'drink' | 'info' {
  if (value === 'info') {
    return 'info'
  }
  if (value === 'party') {
    return 'party'
  }

  if (value === 'drink') {
    return 'drink'
  }

  return 'food'
}

function toNumberId(value: unknown): number | null {
  if (typeof value === 'number') {
    return value
  }

  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return Number(value)
  }

  return null
}

function toRequiredNumberId(value: unknown, label: string): number {
  const id = toNumberId(value)
  if (id == null) {
    throw new Error(`Invalid numeric id for ${label}`)
  }

  return id
}
