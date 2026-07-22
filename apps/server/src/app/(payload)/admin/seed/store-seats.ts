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
  ImportAssetRef,
  MergedStoreSeedSeat,
} from '@/lib/importers/stores'
import type { Image, Seat, Store } from '../../../../payload-types'

const STORES_COLLECTION = 'stores'
const SEATS_COLLECTION = 'seats'
const IMAGES_COLLECTION = 'images'
const SYSTEM_TENANT_ID = 'system'

type ExistingStoreDoc = Pick<
  Store,
  'id' | 'seats' | 'slug' | 'tabelog_store_id' | 'tenant_id'
>
type ExistingSeatDoc = Pick<Seat, 'id' | 'type' | 'thumbnail'>
type ExistingImageDoc = Pick<Image, 'id' | 'source' | 'url'>

export const seedStoreSeats = async ({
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

  let created = 0
  let updated = 0
  let imageCreated = 0
  let imageUpdated = 0
  let skipped = 0

  for (const unit of units) {
    if (unit.seats.length === 0) {
      skipped += 1
      continue
    }

    const tabelogStoreId = normalizeText(unit.storeRef.tabelog_store_id)
    const storeDoc =
      (tabelogStoreId ? storeMap.byTabelogStoreId.get(tabelogStoreId) : null) ??
      storeMap.bySlug.get(unit.store.slug) ??
      null

    if (!storeDoc) {
      skipped += 1
      payload.logger.warn({
        message: 'Skipping seat seed because store was not found',
        storeDirName: unit.storeDirName,
        tabelog_store_id: tabelogStoreId,
      })
      continue
    }

    const existingSeats = await loadExistingSeatsForStore(payload, storeDoc)
    const seatsByMatchKey = new Map(
      existingSeats.map((seat) => [buildSeatMatchKey(seat), seat]),
    )
    const nextSeatIds: number[] = []

    for (const seat of unit.seats) {
      const seatType = normalizeSeatType(seat.type)
      const data = {
        present_title: getSeatPresentTitle(seatType),
        store: toRequiredNumberId(storeDoc.id, `store:${unit.store.slug}`),
        type: seatType,
      }

      const existingSeat =
        seatsByMatchKey.get(buildSeatSeedMatchKey(seat)) ?? null
      const persisted = (
        existingSeat
          ? await payload.update({
              collection: SEATS_COLLECTION,
              id: existingSeat.id,
              data,
              depth: 0,
              overrideAccess: true,
              req,
            })
          : await payload.create({
              collection: SEATS_COLLECTION,
              data,
              draft: false,
              depth: 0,
              overrideAccess: true,
              req,
            })
      ) as Seat

      if (existingSeat) {
        updated += 1
      } else {
        created += 1
      }

      const seatId = toRequiredNumberId(persisted.id, `seat:${seat.key}`)
      nextSeatIds.push(seatId)

      if (seat.image) {
        const imageResult = await upsertSeatImages({
          image: seat.image,
          payload,
          req,
          seat,
          seatId,
          tenantId: normalizeText(storeDoc.tenant_id) ?? SYSTEM_TENANT_ID,
        })

        imageCreated += imageResult.created
        imageUpdated += imageResult.updated

        const currentThumbnailIds = getRelationshipIDs(
          existingSeat?.thumbnail ?? persisted.thumbnail,
        )

        if (
          !areRelationshipIdArraysEqual(
            imageResult.imageIds,
            currentThumbnailIds,
          )
        ) {
          await payload.update({
            collection: SEATS_COLLECTION,
            id: seatId,
            data: {
              thumbnail: imageResult.imageIds,
            },
            depth: 0,
            overrideAccess: true,
            req,
          })
        }
      }
    }

    const currentSeatIds = getRelationshipIDs(storeDoc.seats)
    if (!areRelationshipIdArraysEqual(nextSeatIds, currentSeatIds)) {
      await payload.update({
        collection: STORES_COLLECTION,
        id: storeDoc.id,
        data: {
          seats: nextSeatIds,
        },
        depth: 0,
        overrideAccess: true,
        req,
      })
    }
  }

  payload.logger.info({
    collection: SEATS_COLLECTION,
    created,
    imageCreated,
    imageUpdated,
    skipped,
    stores: units.length,
    updated,
  })

  return {
    collection: SEATS_COLLECTION,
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
  units: Awaited<ReturnType<typeof loadMergedStoreSeedUnits>>,
): Promise<{
  bySlug: Map<string, ExistingStoreDoc>
  byTabelogStoreId: Map<string, ExistingStoreDoc>
}> {
  const tabelogStoreIds = units
    .map((unit) => normalizeText(unit.storeRef.tabelog_store_id))
    .filter((value): value is string => Boolean(value))
  const slugs = units
    .map((unit) => normalizeText(unit.store.slug))
    .filter((value): value is string => Boolean(value))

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

  const docs = result.docs as ExistingStoreDoc[]

  return {
    bySlug: new Map(
      docs
        .filter((doc): doc is ExistingStoreDoc & { slug: string } =>
          Boolean(normalizeText(doc.slug)),
        )
        .map((doc) => [normalizeText(doc.slug) as string, doc]),
    ),
    byTabelogStoreId: new Map(
      docs
        .filter((doc): doc is ExistingStoreDoc & { tabelog_store_id: string } =>
          Boolean(normalizeText(doc.tabelog_store_id)),
        )
        .map((doc) => [normalizeText(doc.tabelog_store_id) as string, doc]),
    ),
  }
}

async function loadExistingSeatsForStore(
  payload: Payload,
  store: ExistingStoreDoc,
): Promise<ExistingSeatDoc[]> {
  const seatIds = getRelationshipIDs(store.seats)
  if (seatIds.length === 0) {
    return []
  }

  const result = await payload.find({
    collection: SEATS_COLLECTION,
    depth: 0,
    limit: seatIds.length,
    overrideAccess: true,
    pagination: false,
    where: {
      id: {
        in: seatIds.map((id) => String(id)),
      },
    },
  })

  return result.docs as ExistingSeatDoc[]
}

async function upsertSeatImages(args: {
  image: ImportAssetRef
  payload: Payload
  req: PayloadRequest
  seat: MergedStoreSeedSeat
  seatId: number
  tenantId: string
}): Promise<{
  created: number
  imageIds: number[]
  updated: number
}> {
  const source = buildSeatImageSource(args.seat, args.image)
  const existing = await args.payload.find({
    collection: IMAGES_COLLECTION,
    depth: 0,
    limit: 2,
    overrideAccess: true,
    pagination: false,
    where: {
      source: {
        equals: source,
      },
    },
  })

  const existingDoc = existing.docs.length
    ? ({
        id: existing.docs[0]?.id,
        source,
        url: normalizeText(existing.docs[0]?.url),
      } as ExistingImageDoc)
    : null

  const data = {
    caption: {
      en: '',
      ja: normalizeText(args.seat.type) ?? '',
      ko: '',
    },
    is_tumbnail: true,
    order: 0,
    prefix: buildImagePrefix({
      relationTo: 'seats',
      type: 'seats',
    }),
    source,
    source_type: 'crawler' as const,
    target: {
      relationTo: 'seats' as const,
      value: args.seatId,
    },
    tenant_id: args.tenantId,
    type: 'seats' as const,
  }

  const uploadFilePath = await createUniqueSeedUploadFilePath(
    args.image.absolutePath,
    source,
  )

  try {
    const persisted = (
      existingDoc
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
          })
    ) as Image

    return {
      created: existingDoc ? 0 : 1,
      imageIds: [toRequiredNumberId(persisted.id, `seat-image:${source}`)],
      updated: existingDoc ? 1 : 0,
    }
  } finally {
    await cleanupPreparedUploadFile(uploadFilePath)
  }
}

function buildSeatMatchKey(seat: ExistingSeatDoc) {
  return normalizeText(seat.type) ?? ''
}

function buildSeatSeedMatchKey(seat: MergedStoreSeedSeat) {
  return normalizeText(seat.type) ?? ''
}

function buildSeatImageSource(
  seat: MergedStoreSeedSeat,
  image: ImportAssetRef,
) {
  return `crawler::seat::${seat.key}::${image.relativePath}`
}

function buildImagePrefix(args: { relationTo: string; type?: string | null }) {
  return [args.relationTo, normalizeText(args.type) ?? null]
    .filter((value): value is string => Boolean(value))
    .join('/')
}

async function createUniqueSeedUploadFilePath(
  filePath: string,
  source: string,
): Promise<string> {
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

function normalizeText(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const normalized = value.trim()
  return normalized ? normalized : null
}

function normalizeSeatType(value: unknown): NonNullable<Seat['type']> {
  switch (value) {
    case 'counter':
    case 'room':
    case 'booking':
    case 'private_room':
    case 'digging_kotatsu':
    case 'stand_bar':
    case 'semi_private_room':
    case 'terrace':
    case 'Separation':
      return value
    case 'table':
    default:
      return 'table'
  }
}

function getSeatPresentTitle(type: NonNullable<Seat['type']>): string {
  switch (type) {
    case 'counter':
      return 'Counter'
    case 'room':
      return 'Room'
    case 'booking':
      return 'Book'
    case 'private_room':
      return 'Private room'
    case 'digging_kotatsu':
      return 'Digging kotatsu'
    case 'stand_bar':
      return 'Stand bar'
    case 'semi_private_room':
      return 'Semi private room'
    case 'terrace':
      return 'Terrace'
    case 'Separation':
      return 'Separation'
    case 'table':
    default:
      return 'Table'
  }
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

function toNumberId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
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
