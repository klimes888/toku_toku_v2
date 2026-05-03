import { createHash } from 'node:crypto'
import { copyFile, mkdir, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { Payload, PayloadRequest } from 'payload'

import { loadMergedStoreSeedUnits } from '@/lib/importers/stores'
import type { ImportAssetRef, MergedStoreSeedUnit } from '@/lib/importers/stores'
import type { Image, Store } from '../../../../payload-types'

const STORES_COLLECTION = 'stores'
const IMAGES_COLLECTION = 'images'
const SYSTEM_TENANT_ID = 'system'

type ExistingStoreDoc = {
  id: number | string
  slug?: string | null
  tabelog_store_id?: string | null
  tenant_id?: string | null
  thumbnail?:
    | Array<
        | number
        | string
        | {
            id?: number | string | null
          }
      >
    | null
  thumbnail_url?: string | null
}
type ExistingCategoryDoc = {
  id: number | string
  slug?: string | null
}
type ExistingImageDoc = Pick<Image, 'id' | 'source' | 'url'>

export const seedStores = async ({
  payload,
  req,
}: {
  payload: Payload
  req: PayloadRequest
}) => {
  const units = await loadMergedStoreSeedUnits()
  const existingStoreMaps = await loadExistingStoreMaps(payload, units)
  const categoryMap = await loadCategoryMap(payload, units)

  let created = 0
  let updated = 0

  for (const unit of units) {
    const tabelogStoreId = normalizeText(unit.store.tabelogStoreId)
    const existing =
      (tabelogStoreId ? existingStoreMaps.byTabelogStoreId.get(tabelogStoreId) : null) ??
      existingStoreMaps.bySlug.get(unit.store.slug) ??
      null

    const categoryIds = unit.store.categories
      .map((slug) => categoryMap.get(slug))
      .filter((id): id is number => id != null)

    const data = {
      address: {
        en: normalizeText(unit.store.address.en) ?? '',
        ja: unit.store.address.ja ?? {},
        ko: normalizeText(unit.store.address.ko) ?? '',
      },
      avg_price: unit.store.avgPrice ?? null,
      categories: categoryIds,
      descript: toLocalizedText(unit.store.descript),
      google_place_id: normalizeText(unit.store.googlePlaceId),
      lat: normalizeText(unit.store.lat) ?? '',
      lng: normalizeText(unit.store.lng) ?? '',
      name: toLocalizedText(unit.store.name),
      opened_date: normalizeText(unit.store.openedDate),
      price_avg: normalizeText(unit.store.priceAvg),
      search_text: toLocalizedText(unit.store.searchText),
      search_token: {
        en: unit.store.searchToken.en,
        ja: unit.store.searchToken.ja,
        ko: unit.store.searchToken.ko,
      },
      slug: unit.store.slug,
      sns: {
        instagram: normalizeText(unit.store.sns.instagram) ?? '',
      },
      sub_descript: toLocalizedText(unit.store.subDescript),
      summary: toLocalizedText(unit.store.summary),
      tabelog_store_id: tabelogStoreId,
      telephone: normalizeText(unit.store.telephone),
      tenant_id: normalizeText(existing?.tenant_id) ?? SYSTEM_TENANT_ID,
      thumbnail_url: normalizeText(unit.store.thumbnailUrl),
      total_rating: unit.store.totalRating ?? null,
    }

    const persisted = (existing
      ? await payload.update({
        collection: STORES_COLLECTION,
        id: existing.id,
        data,
        depth: 0,
        overrideAccess: true,
        req,
      })
      : await payload.create({
        collection: STORES_COLLECTION,
        data,
        draft: false,
        depth: 0,
        overrideAccess: true,
        req,
      })) as Store

    if (existing) {
      updated += 1
    } else {
      created += 1
    }

    const imageResult = await upsertStoreImages({
      images: unit.mainImages,
      payload,
      req,
      store: unit,
      storeId: toRequiredNumberId(persisted.id, `store:${unit.store.slug}`),
      tenantId: normalizeText(persisted.tenant_id) ?? normalizeText(existing?.tenant_id) ?? SYSTEM_TENANT_ID,
    })

    const currentThumbnailIds = getRelationshipIDs(existing?.thumbnail ?? persisted.thumbnail)
    const currentThumbnailUrl = normalizeText(existing?.thumbnail_url ?? persisted.thumbnail_url)

    if (
      !areRelationshipIdArraysEqual(imageResult.imageIds, currentThumbnailIds) ||
      imageResult.primaryImageUrl !== currentThumbnailUrl
    ) {
      await payload.update({
        collection: STORES_COLLECTION,
        id: toRequiredNumberId(persisted.id, `store:${unit.store.slug}`),
        data: {
          thumbnail: imageResult.imageIds,
          thumbnail_url: imageResult.primaryImageUrl,
        },
        depth: 0,
        overrideAccess: true,
        req,
      })
    }
  }

  payload.logger.info({
    collection: STORES_COLLECTION,
    created,
    stores: units.length,
    updated,
  })

  return {
    collection: STORES_COLLECTION,
    created,
    stores: units.length,
    updated,
  }
}

async function loadExistingStoreMaps(
  payload: Payload,
  units: MergedStoreSeedUnit[],
): Promise<{
  bySlug: Map<string, ExistingStoreDoc>
  byTabelogStoreId: Map<string, ExistingStoreDoc>
}> {
  const tabelogStoreIds = units
    .map((unit) => normalizeText(unit.store.tabelogStoreId))
    .filter((value): value is string => Boolean(value))
  const slugs = units.map((unit) => normalizeText(unit.store.slug)).filter((value): value is string => Boolean(value))

  const result = await payload.find({
    collection: STORES_COLLECTION,
    depth: 0,
    limit: Math.max(tabelogStoreIds.length + slugs.length, 1),
    overrideAccess: true,
    pagination: false,
    where: {
      or: [
        {
          tabelog_store_id: {
            in: tabelogStoreIds.length > 0 ? tabelogStoreIds : ['__none__'],
          },
        },
        {
          slug: {
            in: slugs.length > 0 ? slugs : ['__none__'],
          },
        },
      ],
    },
  })

  const docs = result.docs.map((doc) => ({
    id: toNumberId(doc.id),
    slug: normalizeText(doc.slug),
    tabelog_store_id: normalizeText(doc.tabelog_store_id),
    tenant_id: normalizeText(doc.tenant_id) ?? SYSTEM_TENANT_ID,
  }))

  return {
    bySlug: new Map(
      docs
        .filter(
          (doc): doc is { id: number; slug: string; tabelog_store_id: string | null; tenant_id: string } =>
            doc.id != null && Boolean(doc.slug),
        )
        .map((doc) => [doc.slug, doc]),
    ),
    byTabelogStoreId: new Map(
      docs
        .filter(
          (doc): doc is { id: number; slug: string | null; tabelog_store_id: string; tenant_id: string } =>
            doc.id != null && Boolean(doc.tabelog_store_id),
        )
        .map((doc) => [doc.tabelog_store_id, doc]),
    ),
  }
}

async function loadCategoryMap(
  payload: Payload,
  units: MergedStoreSeedUnit[],
): Promise<Map<string, number>> {
  const slugs = Array.from(new Set(units.flatMap((unit) => unit.store.categories)))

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
      .filter((doc): doc is { id: number; slug: string } => doc.id != null && Boolean(doc.slug))
      .map((doc) => [doc.slug, doc.id]),
  )
}

function toLocalizedText(value?: {
  en?: string | null
  ja?: string | null
  ko?: string | null
} | null) {
  return {
    en: normalizeText(value?.en) ?? '',
    ja: normalizeText(value?.ja) ?? '',
    ko: normalizeText(value?.ko) ?? '',
  }
}

function normalizeText(value: unknown) {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text.length > 0 ? text : null
}

function toNumberId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }

  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return Number(value)
  }

  return null
}

async function upsertStoreImages(args: {
  images: ImportAssetRef[]
  payload: Payload
  req: PayloadRequest
  store: MergedStoreSeedUnit
  storeId: number
  tenantId: string
}): Promise<{
  imageIds: number[]
  primaryImageUrl: string | null
}> {
  if (args.images.length === 0) {
    return {
      imageIds: [],
      primaryImageUrl: normalizeText(args.store.store.thumbnailUrl),
    }
  }

  const sources = args.images.map((image, index) => buildStoreImageSource(args.store.storeDirName, image, index))
  const existing = await args.payload.find({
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
      if (!source) return acc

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

  const primaryImageStem = normalizeImageStem(args.store.store.thumbnailUrl)
  const imageIds: number[] = []
  let primaryImageUrl: string | null = normalizeText(args.store.store.thumbnailUrl)

  for (const [index, image] of args.images.entries()) {
    const source = buildStoreImageSource(args.store.storeDirName, image, index)
    const isPrimary = primaryImageStem ? image.fileStem === primaryImageStem : index === 0
    const imageType = isPrimary ? 'thumbnail' as const : 'gallery' as const
    const data = {
      caption: toLocalizedText(args.store.store.name),
      is_tumbnail: isPrimary,
      order: index,
      prefix: buildImagePrefix({
        relationTo: 'stores',
        type: imageType,
      }),
      source,
      source_type: 'crawler' as const,
      target: {
        relationTo: 'stores' as const,
        value: args.storeId,
      },
      tenant_id: args.tenantId,
      type: imageType,
    }

    const uploadFilePath = await createUniqueSeedUploadFilePath(image.absolutePath, source)
    const existingDoc = existingBySource.get(source)

    try {
      const persisted = (existingDoc
        ? await args.payload.update({
            collection: IMAGES_COLLECTION,
            data,
            depth: 0,
            filePath: uploadFilePath,
            id: existingDoc.id,
            overrideAccess: true,
            overwriteExistingFiles: true,
            req: args.req,
          })
        : await args.payload.create({
            collection: IMAGES_COLLECTION,
            data,
            draft: false,
            depth: 0,
            filePath: uploadFilePath,
            overrideAccess: true,
            overwriteExistingFiles: true,
            req: args.req,
          })) as Image

      const persistedId = toRequiredNumberId(persisted.id, `store-image:${source}`)
      imageIds.push(persistedId)

      if (isPrimary) {
        primaryImageUrl = normalizeText(persisted.url) ?? primaryImageUrl
      }
    } finally {
      await cleanupPreparedUploadFile(uploadFilePath)
    }
  }

  return {
    imageIds,
    primaryImageUrl,
  }
}

function buildStoreImageSource(storeDirName: string, image: ImportAssetRef, index: number) {
  return `crawler::${storeDirName}::main::${image.relativePath}::${index}`
}

function buildImagePrefix(args: {
  relationTo: string
  type?: string | null
}) {
  return [args.relationTo, normalizeText(args.type) ?? null]
    .filter((value): value is string => Boolean(value))
    .join('/')
}

async function createUniqueSeedUploadFilePath(filePath: string, source: string): Promise<string> {
  const extension = path.extname(filePath)
  const fileName = `${createHash('sha1').update(source).digest('hex')}${extension}`
  const dirPath = path.join(tmpdir(), 'toku-toku-seed-images')
  const tempFilePath = path.join(dirPath, fileName)

  await mkdir(dirPath, { recursive: true })
  await copyFile(filePath, tempFilePath)

  return tempFilePath
}

async function cleanupPreparedUploadFile(filePath: string): Promise<void> {
  try {
    await unlink(filePath)
  } catch {
    // Ignore temp cleanup failures after the upload has already completed.
  }
}

function normalizeImageStem(value: string | null | undefined): string | null {
  const normalized = normalizeText(value)
  if (!normalized) {
    return null
  }

  return normalized.replace(/\.[a-z0-9]+$/i, '')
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

function areRelationshipIdArraysEqual(left: number[], right: number[]): boolean {
  if (left.length !== right.length) {
    return false
  }

  return left.every((value, index) => String(value) === String(right[index]))
}

function toRequiredNumberId(value: unknown, label: string): number {
  const id = toNumberId(value)
  if (id == null) {
    throw new Error(`Invalid numeric id for ${label}`)
  }

  return id
}
