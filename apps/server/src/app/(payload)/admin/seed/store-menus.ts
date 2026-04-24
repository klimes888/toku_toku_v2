import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Payload, PayloadRequest } from 'payload'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const DEFAULT_REPO_ROOT = path.resolve(dirname, '../../../../../../..')
const DEFAULT_DATAIZATION_ROOT = path.join(DEFAULT_REPO_ROOT, 'crawler/outputs/dataization')

const STORES_COLLECTION = 'stores'
const MENU_GROUPS_COLLECTION = 'menu-groups'
const MENUS_COLLECTION = 'menus'
const IMAGES_COLLECTION = 'images'

type LocalizedText = {
  en?: string | null
  ja?: string | null
  ko?: string | null
}

type StoreRef = {
  store_id?: string | null
  tabelog_store_id?: string | null
}

type DataizedMenuGroup = {
  description?: LocalizedText | null
  key: string
  name: LocalizedText
  order: number
  slug: string
}

type DataizedMenu = {
  currency: string
  description?: LocalizedText | null
  group_key?: string | null
  is_signature?: boolean | null
  key: string
  order: number
  price_amount?: number | null
  price_note?: string | null
  price_text?: string | null
  thumbnail_url?: string | null
  title: LocalizedText
  type: 'menu' | 'party'
}

type DataizedMenuImage = {
  caption?: LocalizedText | null
  file_name: string
  file_path: string
  file_stem: string
  is_tumbnail?: boolean | null
  menu_key: string
  order: number
  relative_path: string
  source: string
  type: 'thumbnail' | 'menu'
}

type MenuGroupsPayload = {
  menu_groups: DataizedMenuGroup[]
  store_ref: StoreRef
}

type MenusPayload = {
  menus: DataizedMenu[]
  store_ref: StoreRef
}

type MenuImagesPayload = {
  menu_images: DataizedMenuImage[]
  store_ref: StoreRef
}

type MenuSeedUnit = {
  menuGroups: DataizedMenuGroup[]
  menuImagesByMenuKey: Map<string, DataizedMenuImage[]>
  menus: DataizedMenu[]
  storeDirName: string
  storeRef: StoreRef
}

type ExistingStoreDoc = {
  id: number | string
  tabelog_store_id?: string | null
}

type ExistingMenuGroupDoc = {
  id: number | string
  slug?: string | null
}

type ExistingMenuDoc = {
  id: number | string
  group?:
    | number
    | string
    | {
        id?: number | string
      }
    | null
  order?: number | null
  price_text?: string | null
  thumbnail?:
    | number
    | string
    | {
        id?: number | string
      }
    | null
  thumbnail_url?: string | null
  title?: LocalizedText | null
  type?: 'menu' | 'party' | null
}

type ExistingImageDoc = {
  id: number | string
  source?: string | null
  url?: string | null
}

type MenuGroupUpsertResult = {
  created: number
  groupIdByKey: Map<string, number | string>
  groupIds: Array<number | string>
  updated: number
}

type MenuUpsertResult = {
  created: number
  imageCreated: number
  imageUpdated: number
  updated: number
}

export const seedStoreMenus = async ({
  payload,
  req,
}: {
  payload: Payload
  req: PayloadRequest
}) => {
  const units = await loadMenuSeedUnits()
  const storeMap = await loadExistingStores(payload, units)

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
      groupIdByKey: groupResult.groupIdByKey,
      menuImagesByMenuKey: unit.menuImagesByMenuKey,
      menus: unit.menus,
      payload,
      req,
      storeId: storeDoc.id,
    })

    await payload.update({
      collection: STORES_COLLECTION,
      id: storeDoc.id,
      data: {
        ['menu-groups']: groupResult.groupIds,
      },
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

async function loadMenuSeedUnits(dataizationRoot = DEFAULT_DATAIZATION_ROOT): Promise<MenuSeedUnit[]> {
  const entries = await readdir(dataizationRoot, { withFileTypes: true })
  const dirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  return Promise.all(dirNames.map((storeDirName) => loadMenuSeedUnit(storeDirName, dataizationRoot)))
}

async function loadMenuSeedUnit(storeDirName: string, dataizationRoot: string): Promise<MenuSeedUnit> {
  const storeDir = path.join(dataizationRoot, storeDirName)
  const [menuGroupsPayload, menusPayload, menuImagesPayload] = await Promise.all([
    readJsonFile<MenuGroupsPayload>(path.join(storeDir, 'menu_groups.payload.json'), {
      menu_groups: [],
      store_ref: {},
    }),
    readJsonFile<MenusPayload>(path.join(storeDir, 'menus.payload.json'), {
      menus: [],
      store_ref: {},
    }),
    readJsonFile<MenuImagesPayload>(path.join(storeDir, 'menu_images.payload.json'), {
      menu_images: [],
      store_ref: {},
    }),
  ])

  const menuImagesByMenuKey = new Map<string, DataizedMenuImage[]>()
  for (const image of menuImagesPayload.menu_images) {
    menuImagesByMenuKey.set(image.menu_key, [...(menuImagesByMenuKey.get(image.menu_key) ?? []), image])
  }

  return {
    menuGroups: menuGroupsPayload.menu_groups ?? [],
    menuImagesByMenuKey,
    menus: menusPayload.menus ?? [],
    storeDirName,
    storeRef: menusPayload.store_ref ?? menuGroupsPayload.store_ref ?? menuImagesPayload.store_ref ?? {},
  }
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await readFile(filePath, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

async function loadExistingStores(
  payload: Payload,
  units: MenuSeedUnit[],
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
        id: doc.id,
        tabelog_store_id: normalizeText(doc.tabelog_store_id),
      }))
      .filter(
        (doc): doc is ExistingStoreDoc & { tabelog_store_id: string } => Boolean(doc.tabelog_store_id),
      )
      .map((doc) => [doc.tabelog_store_id, doc]),
  )
}

async function upsertMenuGroupsForStore({
  groups,
  payload,
  req,
  storeId,
}: {
  groups: DataizedMenuGroup[]
  payload: Payload
  req: PayloadRequest
  storeId: number | string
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
      .filter((doc): doc is ExistingMenuGroupDoc & { slug: string } => Boolean(doc.slug))
      .map((doc) => [doc.slug, doc]),
  )

  const groupIdByKey = new Map<string, number | string>()
  const groupIds: Array<number | string> = []
  let created = 0
  let updated = 0

  for (const group of groups) {
    const data = {
      description: ensureLocalizedText(group.description),
      name: ensureLocalizedText(group.name),
      order: group.order,
      slug: group.slug,
      store: storeId,
    }

    const existingDoc = existingBySlug.get(group.slug)
    const persisted = existingDoc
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
          depth: 0,
          overrideAccess: true,
          req,
        })

    if (existingDoc) {
      updated += 1
    } else {
      created += 1
    }

    groupIdByKey.set(group.key, persisted.id)
    groupIds.push(persisted.id)
  }

  return {
    created,
    groupIdByKey,
    groupIds,
    updated,
  }
}

async function upsertMenusForStore({
  groupIdByKey,
  menuImagesByMenuKey,
  menus,
  payload,
  req,
  storeId,
}: {
  groupIdByKey: Map<string, number | string>
  menuImagesByMenuKey: Map<string, DataizedMenuImage[]>
  menus: DataizedMenu[]
  payload: Payload
  req: PayloadRequest
  storeId: number | string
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
  for (const doc of existing.docs) {
    const key = buildMenuMatchKey({
      groupId: getRelationshipID(doc.group),
      order: doc.order ?? null,
      priceText: normalizeText(doc.price_text),
      title: getLocalizedJaText(doc.title),
      type: normalizeMenuType(doc.type),
    })
    existingBuckets.set(key, [...(existingBuckets.get(key) ?? []), doc])
  }

  let created = 0
  let updated = 0
  let imageCreated = 0
  let imageUpdated = 0

  for (const menu of menus) {
    const groupId = menu.group_key ? (groupIdByKey.get(menu.group_key) ?? null) : null
    const data = {
      currency: normalizeText(menu.currency) ?? 'JPY',
      description: ensureLocalizedText(menu.description),
      group: groupId,
      is_signature: Boolean(menu.is_signature),
      order: menu.order,
      price_amount: menu.price_amount ?? null,
      price_note: normalizeText(menu.price_note),
      price_text: normalizeText(menu.price_text),
      store: storeId,
      thumbnail_url: normalizeText(menu.thumbnail_url),
      title: ensureLocalizedText(menu.title),
      type: normalizeMenuType(menu.type),
    }
    const matchKey = buildMenuMatchKey({
      groupId,
      order: menu.order,
      priceText: normalizeText(menu.price_text),
      title: getLocalizedJaText(menu.title),
      type: normalizeMenuType(menu.type),
    })
    const existingDoc = shiftExistingMenu(existingBuckets, matchKey)
    const persisted = existingDoc
      ? await payload.update({
          collection: MENUS_COLLECTION,
          id: existingDoc.id,
          data,
          depth: 0,
          overrideAccess: true,
          req,
        })
      : await payload.create({
          collection: MENUS_COLLECTION,
          data,
          depth: 0,
          overrideAccess: true,
          req,
        })

    if (existingDoc) {
      updated += 1
    } else {
      created += 1
    }

    const imageResult = await upsertMenuImages({
      images: menuImagesByMenuKey.get(menu.key) ?? [],
      menu,
      menuId: persisted.id,
      payload,
      req,
    })

    imageCreated += imageResult.created
    imageUpdated += imageResult.updated

    const primaryImageId = imageResult.primaryImageId
    const primaryImageUrl = imageResult.primaryImageUrl ?? normalizeText(menu.thumbnail_url)
    const currentThumbnailId = getRelationshipID(existingDoc?.thumbnail ?? persisted.thumbnail)
    const currentThumbnailUrl = normalizeText(existingDoc?.thumbnail_url ?? persisted.thumbnail_url)

    if (primaryImageId !== currentThumbnailId || primaryImageUrl !== currentThumbnailUrl) {
      await payload.update({
        collection: MENUS_COLLECTION,
        id: persisted.id,
        data: {
          thumbnail: primaryImageId,
          thumbnail_url: primaryImageUrl,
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
    updated,
  }
}

async function upsertMenuImages({
  images,
  menu,
  menuId,
  payload,
  req,
}: {
  images: DataizedMenuImage[]
  menu: DataizedMenu
  menuId: number | string
  payload: Payload
  req: PayloadRequest
}): Promise<{
  created: number
  primaryImageId: number | string | null
  primaryImageUrl: string | null
  updated: number
}> {
  if (images.length === 0) {
    return {
      created: 0,
      primaryImageId: null,
      primaryImageUrl: null,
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
  let updated = 0
  let primaryImageId: number | string | null = null
  let primaryImageUrl: string | null = null

  for (const image of images) {
    const data = {
      caption: ensureLocalizedText(image.caption ?? menu.title),
      is_tumbnail: Boolean(image.is_tumbnail),
      order: image.order,
      source: image.source,
      source_type: 'crawler' as const,
      target: {
        relationTo: 'menus' as const,
        value: menuId,
      },
      type: image.type,
    }
    const existingDoc = existingBySource.get(image.source)
    const persisted = existingDoc
      ? await payload.update({
          collection: IMAGES_COLLECTION,
          data,
          depth: 0,
          filePath: image.file_path,
          id: existingDoc.id,
          overrideAccess: true,
          overwriteExistingFiles: true,
          req,
        })
      : await payload.create({
          collection: IMAGES_COLLECTION,
          data,
          depth: 0,
          filePath: image.file_path,
          overrideAccess: true,
          overwriteExistingFiles: true,
          req,
        })

    if (existingDoc) {
      updated += 1
    } else {
      created += 1
    }

    if (Boolean(image.is_tumbnail)) {
      primaryImageId = persisted.id
      primaryImageUrl = normalizeText(persisted.url) ?? normalizeText(menu.thumbnail_url)
    }
  }

  return {
    created,
    primaryImageId,
    primaryImageUrl,
    updated,
  }
}

function buildMenuMatchKey({
  groupId,
  order,
  priceText,
  title,
  type,
}: {
  groupId: number | string | null
  order: number | null
  priceText: string | null
  title: string | null
  type: 'menu' | 'party'
}): string {
  return [type, title ?? '', priceText ?? '', String(order ?? ''), String(groupId ?? '')].join('::')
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
  return current
}

function ensureLocalizedText(value: LocalizedText | null | undefined): { en: string; ja: string; ko: string } {
  return {
    en: normalizeText(value?.en) ?? '',
    ja: normalizeText(value?.ja) ?? '',
    ko: normalizeText(value?.ko) ?? '',
  }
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

function getRelationshipID(value: unknown): number | string | null {
  if (typeof value === 'number' || typeof value === 'string') {
    return value
  }

  if (!value || typeof value !== 'object' || !('id' in value)) {
    return null
  }

  const id = value.id
  return typeof id === 'number' || typeof id === 'string' ? id : null
}

function normalizeMenuType(value: unknown): 'menu' | 'party' {
  return value === 'party' ? 'party' : 'menu'
}
