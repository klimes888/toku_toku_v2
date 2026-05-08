import type { Payload, PayloadRequest } from 'payload'

import { loadMergedStoreSeedUnits } from '@/lib/importers/stores'
import type { MergedStoreSeedUnit } from '@/lib/importers/stores'
import type { PopularTime, Store } from '../../../../payload-types'

const STORES_COLLECTION = 'stores'
const POPULAR_TIMES_COLLECTION = 'popular-times'

type ExistingStoreDoc = Pick<Store, 'id' | 'slug' | 'tabelog_store_id' | 'tenant_id'>
type ExistingPopularTimeDoc = Pick<PopularTime, 'day_of_week' | 'hour' | 'id' | 'occupancy_percent' | 'store'>

export const seedPopularTimes = async ({
  payload,
  req,
}: {
  payload: Payload
  req: PayloadRequest
}) => {
  const units = await loadMergedStoreSeedUnits()
  const storeMap = await loadExistingStores(payload, units)

  let created = 0
  let updated = 0
  let skipped = 0

  for (const unit of units) {
    if (unit.popularTimes.length === 0) {
      skipped += 1
      continue
    }

    const tabelogStoreId = normalizeText(unit.store.tabelogStoreId)
    const storeDoc =
      (tabelogStoreId ? storeMap.byTabelogStoreId.get(tabelogStoreId) : null) ??
      storeMap.bySlug.get(unit.store.slug) ??
      null

    if (!storeDoc) {
      skipped += 1
      payload.logger.warn({
        message: 'Skipping popular-times seed because store was not found',
        storeDirName: unit.storeDirName,
        tabelog_store_id: tabelogStoreId,
      })
      continue
    }

    const storeId = toRequiredNumberId(storeDoc.id, `store:${unit.store.slug}`)
    const existingRows = await loadExistingPopularTimes(payload, storeId)
    const existingByKey = new Map(existingRows.map((row) => [buildPopularTimeKey(row.day_of_week, row.hour), row]))
    const popularTimeIds: number[] = []

    for (const row of unit.popularTimes) {
      const key = buildPopularTimeKey(row.dayOfWeek, row.hour)
      const existing = existingByKey.get(key) ?? null

      const data = {
        day_of_week: row.dayOfWeek,
        hour: row.hour,
        occupancy_percent: row.occupancyPercent,
        store: storeId,
        tenant_id: normalizeText(storeDoc.tenant_id) ?? 'system',
      }

      if (existing) {
        const persisted = await payload.update({
          collection: POPULAR_TIMES_COLLECTION,
          id: existing.id,
          data,
          depth: 0,
          overrideAccess: true,
          req,
        })
        popularTimeIds.push(toRequiredNumberId(persisted.id, `popular-time:${key}`))
        updated += 1
      } else {
        const persisted = await payload.create({
          collection: POPULAR_TIMES_COLLECTION,
          data,
          draft: false,
          depth: 0,
          overrideAccess: true,
          req,
        })
        popularTimeIds.push(toRequiredNumberId(persisted.id, `popular-time:${key}`))
        created += 1
      }
    }

    await payload.update({
      collection: STORES_COLLECTION,
      id: storeId,
      data: {
        'popular-times': dedupeNumberIds(popularTimeIds),
      },
      depth: 0,
      overrideAccess: true,
      req,
    })
  }

  payload.logger.info({
    collection: POPULAR_TIMES_COLLECTION,
    created,
    skipped,
    stores: units.length,
    updated,
  })

  return {
    collection: POPULAR_TIMES_COLLECTION,
    created,
    skipped,
    stores: units.length,
    updated,
  }
}

async function loadExistingStores(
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

  const docs = result.docs as ExistingStoreDoc[]

  return {
    bySlug: new Map(
      docs
        .filter((doc): doc is ExistingStoreDoc & { slug: string } => Boolean(normalizeText(doc.slug)))
        .map((doc) => [normalizeText(doc.slug) as string, doc]),
    ),
    byTabelogStoreId: new Map(
      docs
        .filter(
          (doc): doc is ExistingStoreDoc & { tabelog_store_id: string } =>
            Boolean(normalizeText(doc.tabelog_store_id)),
        )
        .map((doc) => [normalizeText(doc.tabelog_store_id) as string, doc]),
    ),
  }
}

async function loadExistingPopularTimes(payload: Payload, storeId: number): Promise<ExistingPopularTimeDoc[]> {
  const result = await payload.find({
    collection: POPULAR_TIMES_COLLECTION,
    depth: 0,
    limit: 500,
    overrideAccess: true,
    pagination: false,
    where: {
      store: {
        equals: storeId,
      },
    },
  })

  return result.docs as ExistingPopularTimeDoc[]
}

function normalizeText(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const text = value.trim()
  return text.length > 0 ? text : null
}

function toRequiredNumberId(value: number | string, context: string): number {
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(numeric)) {
    throw new Error(`Expected numeric id for ${context}`)
  }
  return numeric
}

function buildPopularTimeKey(dayOfWeek: number | null | undefined, hour: number | null | undefined): string {
  return `${dayOfWeek ?? 'x'}:${hour ?? 'x'}`
}

function dedupeNumberIds(values: number[]): number[] {
  return Array.from(new Set(values))
}
