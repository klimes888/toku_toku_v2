import type { Payload, PayloadRequest } from 'payload'

import {
  loadMergedStoreSeedUnits,
} from '@/lib/importers/stores'
import { resolveCrawlingSeedSource, type CrawlingSeedSource, shouldUseBundledInputs } from './source'

const STORES_COLLECTION = 'stores'
const SEATS_COLLECTION = 'seats'
const CATEGORIES_COLLECTION = 'categories'

const SEAT_CATEGORY_SLUG_BY_TYPE = {
  Separation: null,
  booking: null,
  counter: 'seat_counter',
  digging_kotatsu: 'seat_digging_kotatsu',
  private_room: 'seat_private_room',
  room: 'seat_room',
  semi_private_room: 'seat_semi_private_room',
  stand_bar: 'seat_stand_bar',
  table: 'seat_table',
  terrace: 'seat_terrace',
} as const

type ExistingStoreDoc = {
  id: number | string
  slug?: string | null
  seats?: Array<
    | number
    | string
    | {
        id?: number | string | null
      }
  > | null
}

type ExistingSeatDoc = {
  id: number | string
  type?: string | null
  categories?: Array<
    | number
    | string
    | {
        id?: number | string | null
      }
  > | null
}

type ExistingCategoryDoc = {
  id: number | string
  slug?: string | null
}

export const seedSeatCategories = async ({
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
  const eligibleStoreKeys = new Set(units.map((unit) => unit.store.slug))
  const seatCategoryMap = await loadSeatCategoryMap(payload)
  const stores = (await loadStoresWithSeats(payload)).filter((store) =>
    store.slug ? eligibleStoreKeys.has(store.slug) : false,
  )
  const seatIds = collectSeatIds(stores)

  if (seatIds.length === 0) {
    payload.logger.info({
      collection: SEATS_COLLECTION,
      categorized: 0,
      message: 'No store-linked seats found for seat category assignment',
      skipped: 0,
      stores: stores.length,
      unsupported: 0,
    })

    return {
      categorized: 0,
      collection: SEATS_COLLECTION,
      skipped: 0,
      stores: stores.length,
      unsupported: 0,
    }
  }

  const seats = await loadSeatsByIds(payload, seatIds)
  let categorized = 0
  let skipped = 0
  let unsupported = 0

  for (const seat of seats) {
    const seatType = normalizeText(seat.type)
    if (!seatType) {
      skipped += 1
      continue
    }

    const categorySlug =
      SEAT_CATEGORY_SLUG_BY_TYPE[
        seatType as keyof typeof SEAT_CATEGORY_SLUG_BY_TYPE
      ] ?? null
    if (!categorySlug) {
      unsupported += 1
      payload.logger.warn({
        message: 'Skipping seat category assignment for unsupported seat type',
        seatId: seat.id,
        type: seatType,
      })
      continue
    }

    const categoryId = seatCategoryMap.get(categorySlug)
    if (!categoryId) {
      skipped += 1
      payload.logger.warn({
        categorySlug,
        message:
          'Skipping seat category assignment because category was not seeded',
        seatId: seat.id,
        type: seatType,
      })
      continue
    }

    await payload.update({
      collection: SEATS_COLLECTION,
      data: {
        categories: [categoryId],
      },
      depth: 0,
      id: seat.id,
      overrideAccess: true,
      req,
    })

    categorized += 1
  }

  payload.logger.info({
    categorized,
    collection: SEATS_COLLECTION,
    skipped,
    stores: stores.length,
    unsupported,
  })

  return {
    categorized,
    collection: SEATS_COLLECTION,
    skipped,
    stores: stores.length,
    unsupported,
  }
}

async function loadSeatCategoryMap(
  payload: Payload,
): Promise<Map<string, number>> {
  const slugs = Array.from(
    new Set(Object.values(SEAT_CATEGORY_SLUG_BY_TYPE).filter(Boolean)),
  )

  const result = await payload.find({
    collection: CATEGORIES_COLLECTION,
    depth: 0,
    limit: slugs.length || 1,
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
      .map(
        (doc) =>
          [
            normalizeText((doc as ExistingCategoryDoc).slug) ?? '',
            toNumberId(doc.id),
          ] as const,
      )
      .filter(
        (entry): entry is [string, number] =>
          Boolean(entry[0]) && entry[1] != null,
      ),
  )
}

async function loadStoresWithSeats(
  payload: Payload,
): Promise<ExistingStoreDoc[]> {
  const result = await payload.find({
    collection: STORES_COLLECTION,
    depth: 0,
    limit: 1000,
    overrideAccess: true,
    pagination: false,
  })

  return result.docs as ExistingStoreDoc[]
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

function collectSeatIds(stores: ExistingStoreDoc[]): Array<number | string> {
  const ids: Array<number | string> = []
  const seen = new Set<string>()

  for (const store of stores) {
    const seatRelations = Array.isArray(store.seats) ? store.seats : []
    for (const relation of seatRelations) {
      const id = extractRelationId(relation)
      if (!id) continue
      const key = String(id)
      if (seen.has(key)) continue
      seen.add(key)
      ids.push(id)
    }
  }

  return ids
}

async function loadSeatsByIds(
  payload: Payload,
  seatIds: Array<number | string>,
): Promise<ExistingSeatDoc[]> {
  const result = await payload.find({
    collection: SEATS_COLLECTION,
    depth: 0,
    limit: seatIds.length || 1,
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

function extractRelationId(
  relation:
    | number
    | string
    | {
        id?: number | string | null
      }
    | null
    | undefined,
) {
  if (typeof relation === 'number' || typeof relation === 'string') {
    return relation
  }

  if (
    relation &&
    (typeof relation.id === 'number' || typeof relation.id === 'string')
  ) {
    return relation.id
  }

  return null
}

function normalizeText(value: unknown) {
  if (value == null) return null
  const text = String(value).trim()
  return text || null
}
