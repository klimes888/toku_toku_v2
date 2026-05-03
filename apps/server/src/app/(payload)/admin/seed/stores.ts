import type { Payload, PayloadRequest } from 'payload'

import { loadMergedStoreSeedUnits } from '@/lib/importers/stores'
import type { MergedStoreSeedUnit } from '@/lib/importers/stores'

const STORES_COLLECTION = 'stores'
const SYSTEM_TENANT_ID = 'system'

type ExistingStoreDoc = {
  id: number | string
  slug?: string | null
  tabelog_store_id?: string | null
  tenant_id?: string | null
}
type ExistingCategoryDoc = {
  id: number | string
  slug?: string | null
}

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
      descript: ensureLocalizedText(unit.store.descript),
      google_place_id: normalizeText(unit.store.googlePlaceId),
      lat: normalizeText(unit.store.lat) ?? '',
      lng: normalizeText(unit.store.lng) ?? '',
      name: ensureLocalizedText(unit.store.name),
      opened_date: normalizeText(unit.store.openedDate),
      price_avg: normalizeText(unit.store.priceAvg),
      search_text: ensureLocalizedText(unit.store.searchText),
      search_token: {
        en: unit.store.searchToken.en,
        ja: unit.store.searchToken.ja,
        ko: unit.store.searchToken.ko,
      },
      slug: unit.store.slug,
      sns: {
        instagram: normalizeText(unit.store.sns.instagram) ?? '',
      },
      sub_descript: ensureLocalizedText(unit.store.subDescript),
      summary: ensureLocalizedText(unit.store.summary),
      tabelog_store_id: tabelogStoreId,
      telephone: normalizeText(unit.store.telephone),
      tenant_id: normalizeText(existing?.tenant_id) ?? SYSTEM_TENANT_ID,
      thumbnail_url: normalizeText(unit.store.thumbnailUrl),
      total_rating: unit.store.totalRating ?? null,
    }

    if (existing) {
      await payload.update({
        collection: STORES_COLLECTION,
        id: existing.id,
        data,
        depth: 0,
        overrideAccess: true,
        req,
      })
      updated += 1
      continue
    }

    await payload.create({
      collection: STORES_COLLECTION,
      data,
      draft: false,
      depth: 0,
      overrideAccess: true,
      req,
    })
    created += 1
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

function ensureLocalizedText(value?: {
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
