import { createHash } from 'node:crypto'
import { copyFile, mkdir, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { Payload, PayloadRequest } from 'payload'
import {
  buildStoreTenantId,
  buildTenantPresentTitle,
  buildTenantSlug,
  SYSTEM_TENANT_ID,
} from './tenant-keys'
import { resolveCrawlingSeedSource, type CrawlingSeedSource, shouldUseBundledInputs } from './source'

import {
  loadMergedStoreSeedUnits,
} from '@/lib/importers/stores'
import type {
  ImportAssetRef,
  MergedStoreSeedUnit,
} from '@/lib/importers/stores'
import type {
  Genre,
  Image,
  Payment,
  Rating,
  Store,
  StoreOpeningHour,
  StorePriceRange,
  StoreSpecialHour,
} from '../../../../payload-types'

const STORES_COLLECTION = 'stores'
const GENRES_COLLECTION = 'genres'
const IMAGES_COLLECTION = 'images'
const PAYMENTS_COLLECTION = 'payments'
const RATINGS_COLLECTION = 'ratings'
const STORE_OPENING_HOURS_COLLECTION = 'store_opening_hours'
const STORE_SPECIAL_HOURS_COLLECTION = 'store_special_hours'
const STORE_PRICE_RANGE_COLLECTION = 'store_price_range'
const TENANTS_COLLECTION = 'tenants'
type ExistingStoreDoc = {
  genres?: Store['genres'] | null
  id: number | string
  is_closed?: Store['is_closed'] | null
  payments?: Store['payments'] | null
  ratings?: Store['ratings'] | null
  slug?: string | null
  store_opening_hours?: Store['store_opening_hours'] | null
  store_price_range?: Store['store_price_range'] | null
  store_special_hours?: Store['store_special_hours'] | null
  tabelog_store_id?: string | null
  tenant_id?: string | null
  thumbnail?: Store['thumbnail'] | null
}
type ExistingTenantDoc = {
  id: number | string
  tenant_id?: string | null
}
type ExistingCategoryDoc = {
  id: number | string
  slug?: string | null
}
type ExistingLocationCategoryDoc = {
  id: number | string
  full_path?: string | null
  kind?: string | null
  level?: number | null
  slug?: string | null
  title?: {
    en?: string | null
    ja?: string | null
    ko?: string | null
  } | null
}
type ExistingGenreDoc = Pick<Genre, 'id' | 'slug'>
type ExistingImageDoc = Pick<Image, 'id' | 'source' | 'url'>
type ExistingPaymentDoc = Pick<Payment, 'id' | 'descript' | 'type' | 'value'>
type ExistingRatingDoc = Pick<Rating, 'id' | 'ratings' | 'section' | 'type'>
type ExistingStoreOpeningHourDoc = Pick<
  StoreOpeningHour,
  'id' | 'closed' | 'close_time' | 'day_of_week' | 'last_order' | 'open_time'
>
type ExistingStorePriceRangeDoc = Pick<
  StorePriceRange,
  'id' | 'max_price' | 'min_price' | 'order' | 'price_level' | 'vote'
>
type ExistingStoreSpecialHourDoc = Pick<
  StoreSpecialHour,
  'id' | 'closed' | 'close_time' | 'day_of_week' | 'last_order' | 'open_time'
>
type RatingType = NonNullable<Rating['type']>
type StoreDayOfWeek = NonNullable<StoreOpeningHour['day_of_week']>
type SeedableCollection =
  | typeof STORE_OPENING_HOURS_COLLECTION
  | typeof STORE_SPECIAL_HOURS_COLLECTION
  | typeof STORE_PRICE_RANGE_COLLECTION
  | typeof RATINGS_COLLECTION

export const seedStores = async ({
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
  await upsertStoreTenants({ payload, req, units })
  const existingStoreMaps = await loadExistingStoreMaps(payload, units)
  const categoryMap = await loadCategoryMap(payload, units)
  const locationCategoryIndex = await loadLocationCategoryIndex(payload)
  const genreMap = await loadGenreMap(payload, units)

  let created = 0
  let updated = 0
  for (const unit of units) {
    const tabelogStoreId = normalizeText(unit.store.tabelogStoreId)

    const existing =
      (tabelogStoreId
        ? existingStoreMaps.byTabelogStoreId.get(tabelogStoreId)
        : null) ??
      existingStoreMaps.bySlug.get(unit.store.slug) ??
      null

    const categoryIds = unit.store.categories
      .map((slug) => categoryMap.get(slug))
      .filter((id): id is number => id != null)
    const inferredLocationCategorySlugs = resolveLocationCategorySlugsFromAddress(
      unit.store.address,
      locationCategoryIndex,
    )
    const locationCategorySlugs =
      inferredLocationCategorySlugs.length > 0
        ? inferredLocationCategorySlugs
        : unit.store.locationCategories

    const locationCategoryIds = locationCategorySlugs
      .map((slug) => locationCategoryIndex.bySlug.get(slug)?.id ?? null)
      .filter((id): id is number => id != null)
    const tenantId = resolveStoreTenantId({
      existingTenantId: existing?.tenant_id,
      unit,
    })

    const rating_summaries: Store['rating_summaries'] = []
    if (unit.store.tabelogUrl && unit.store.totalRating != null) {
      rating_summaries.push({
        service_type: 'tabelog',
        service_url: unit.store.tabelogUrl,
        review_count: unit.store.tabelogReviewCount ?? 0,
        rating: unit.store.totalRating,
      })
    }
    if (unit.store.googlePlaceUrl && unit.store.googleRating != null) {
      rating_summaries.push({
        service_type: 'google',
        service_url: unit.store.googlePlaceUrl,
        review_count: unit.store.googleReviewTotalCount ?? 0,
        rating: unit.store.googleRating,
      })
    }

    const aiRating =
      unit.ratings.find((item) => item.type === 'total')?.ratings ?? null

    const data = {
      address: {
        en: unit.store.address.en ?? {},
        ja: unit.store.address.ja ?? {},
        ko: unit.store.address.ko ?? {},
      },
      avg_price: unit.store.avgPrice ?? null,
      categories: categoryIds,
      descript: toLocalizedText(unit.store.descript),
      google_place_id: normalizeText(unit.store.googlePlaceId),
      is_closed: unit.store.isClosed ?? existing?.is_closed ?? null,
      lat: normalizeText(unit.store.lat) ?? '',
      lng: normalizeText(unit.store.lng) ?? '',
      location_categories: locationCategoryIds,
      name: toLocalizedText(unit.store.name),
      opened_date: normalizeText(unit.store.openedDate),
      notice: toLocalizedText(unit.store.notice),
      present_title: buildStorePresentTitle(unit),
      price_avg:
        computePriceAvgFromRanges(unit.storePriceRange) ??
        normalizeText(unit.store.priceAvg),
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
      tenant_id: tenantId,
      total_rating: unit.store.totalRating ?? null,
      rating_summaries,
      rating: aiRating,
    }

    const persisted = (
      existing
        ? await payload.update({
            collection: STORES_COLLECTION,
            id: existing.id,
            data: data as any,
            depth: 0,
            overrideAccess: true,
            req,
          })
        : await payload.create({
            collection: STORES_COLLECTION,
            data: data as any,
            draft: false,
            depth: 0,
            overrideAccess: true,
            req,
          })
    ) as Store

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
      tenantId: normalizeText(persisted.tenant_id) ?? tenantId,
    })
    const storeId = toRequiredNumberId(persisted.id, `store:${unit.store.slug}`)
    const genreIds = await upsertGenresForStore({
      existingGenreMap: genreMap,
      genres: unit.store.genres,
      payload,
      req,
    })
    const paymentIds = await upsertPaymentsForStore({
      payload,
      payments: unit.payments,
      req,
    })
    const openingHourIds = await upsertStoreOpeningHoursForStore({
      currentIds: getRelationshipIDs(
        existing?.store_opening_hours ?? persisted.store_opening_hours,
      ),
      openingHours: unit.storeOpeningHours,
      payload,
      req,
      storeId,
    })
    const specialHourIds = await upsertStoreSpecialHoursForStore({
      currentIds: getRelationshipIDs(
        existing?.store_special_hours ?? persisted.store_special_hours,
      ),
      payload,
      req,
      specialHours: unit.storeSpecialHours,
      storeId,
    })
    const priceRangeIds = await upsertStorePriceRangesForStore({
      currentIds: getRelationshipIDs(
        existing?.store_price_range ?? persisted.store_price_range,
      ),
      payload,
      priceRanges: unit.storePriceRange,
      req,
      storeId,
    })
    const ratingIds = await upsertRatingsForStore({
      currentIds: getRelationshipIDs(existing?.ratings ?? persisted.ratings),
      payload,
      ratings: unit.ratings,
      req,
      storeId,
    })

    await payload.update({
      collection: STORES_COLLECTION,
      id: storeId,
      data: {
        genres: genreIds,
        payments: paymentIds,
        ratings: ratingIds,
        store_opening_hours: openingHourIds,
        store_price_range: priceRangeIds,
        store_special_hours: specialHourIds,
        thumbnail: imageResult.imageIds,
      } as any,
      depth: 0,
      overrideAccess: true,
      req,
    })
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

function resolveStoreTenantId(args: {
  existingTenantId?: string | null
  unit: MergedStoreSeedUnit
}): string {
  const existingTenantId = normalizeText(args.existingTenantId)

  if (existingTenantId && existingTenantId !== SYSTEM_TENANT_ID) {
    return existingTenantId
  }

  return buildStoreTenantId(args.unit)
}

async function upsertStoreTenants(args: {
  payload: Payload
  req: PayloadRequest
  units: MergedStoreSeedUnit[]
}) {
  const { payload, req, units } = args
  const tenantIds = Array.from(
    new Set(units.map((unit) => buildStoreTenantId(unit))),
  )

  if (tenantIds.length === 0) {
    return new Map<string, ExistingTenantDoc>()
  }

  const existing = await payload.find({
    collection: TENANTS_COLLECTION,
    depth: 0,
    limit: tenantIds.length + 10,
    overrideAccess: true,
    pagination: false,
    where: {
      tenant_id: {
        in: tenantIds,
      },
    },
  })

  const existingByTenantId = new Map<string, ExistingTenantDoc>()
  for (const doc of existing.docs) {
    const tenantId = normalizeText((doc as ExistingTenantDoc).tenant_id)
    if (!tenantId) {
      continue
    }

    existingByTenantId.set(tenantId, {
      id: doc.id,
      tenant_id: tenantId,
    })
  }

  for (const unit of units) {
    const tenantId = buildStoreTenantId(unit)
    const current = existingByTenantId.get(tenantId)
    const presentTitle = buildTenantPresentTitle(unit)
    const data = {
      tenant_id: tenantId,
      slug: buildTenantSlug(tenantId),
      present_title: presentTitle,
      name: {
        en: unit.store.name.en,
        ja: unit.store.name.ja,
        ko: unit.store.name.ko,
      },
      descript: `Store tenant for ${presentTitle}`,
    }

    if (current) {
      await payload.update({
        collection: TENANTS_COLLECTION,
        id: current.id,
        data,
        depth: 0,
        overrideAccess: true,
        req,
      })
      continue
    }

    const created = await payload.create({
      collection: TENANTS_COLLECTION,
      data,
      draft: false,
      depth: 0,
      overrideAccess: true,
      req,
    })

    existingByTenantId.set(tenantId, {
      id: created.id,
      tenant_id: tenantId,
    })
  }

  return existingByTenantId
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

  const bySlug = new Map<string, ExistingStoreDoc>()
  const byTabelogStoreId = new Map<string, ExistingStoreDoc>()

  for (const doc of result.docs) {
    const id = toNumberId(doc.id)
    if (id == null) continue

    const normalizedDoc: ExistingStoreDoc = {
      ...(doc as ExistingStoreDoc),
      id,
      slug: normalizeText(doc.slug),
      tabelog_store_id: normalizeText(doc.tabelog_store_id),
      tenant_id: normalizeText(doc.tenant_id) ?? SYSTEM_TENANT_ID,
    }

    if (normalizedDoc.slug) {
      bySlug.set(normalizedDoc.slug, normalizedDoc)
    }

    if (normalizedDoc.tabelog_store_id) {
      byTabelogStoreId.set(normalizedDoc.tabelog_store_id, normalizedDoc)
    }
  }

  return {
    bySlug,
    byTabelogStoreId,
  }
}

async function loadCategoryMap(
  payload: Payload,
  units: MergedStoreSeedUnit[],
): Promise<Map<string, number>> {
  const slugs = Array.from(
    new Set(units.flatMap((unit) => unit.store.categories)),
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

type LocationCategoryLookup = {
  byFullPath: Map<string, ExistingLocationCategoryDoc>
  byId: Map<string, ExistingLocationCategoryDoc>
  bySlug: Map<string, ExistingLocationCategoryDoc>
  all: ExistingLocationCategoryDoc[]
}

function normalizeLocationText(value?: string | null): string {
  const normalized = normalizeText(value)
  if (!normalized) return ''

  return normalized
    .replace(/\s+/g, '')
    .replace(/[ 　]/g, '')
}

function stripJapaneseAdministrativeSuffix(value: string): string {
  return value.replace(/[都道府県市区町村]$/u, '')
}

function getJapaneseTitle(doc: ExistingLocationCategoryDoc): string {
  return normalizeLocationText(
    doc.title?.ja ?? doc.title?.ko ?? doc.title?.en ?? doc.slug ?? '',
  )
}

function getNormalizedCategoryCandidates(
  lookup: LocationCategoryLookup,
  args: {
    kind?: 'prefecture' | 'city' | 'ward' | 'district'
    text: string
  },
): ExistingLocationCategoryDoc[] {
  const normalizedText = normalizeLocationText(args.text)
  if (!normalizedText) return []

  return lookup.all
    .filter((doc) => {
      if (args.kind && doc.kind !== args.kind) {
        return false
      }

      const title = getJapaneseTitle(doc)
      if (!title) return false

      const normalizedSlug = normalizeLocationText(doc.slug ?? '')
      if (normalizedText === title || normalizedText === normalizedSlug) {
        return true
      }

      if (
        normalizedText.includes(title) ||
        normalizedText.includes(normalizedSlug) ||
        title.includes(normalizedText) ||
        normalizedSlug.includes(normalizedText)
      ) {
        return true
      }

      const strippedText = stripJapaneseAdministrativeSuffix(normalizedText)
      const strippedTitle = stripJapaneseAdministrativeSuffix(title)
      return (
        strippedText === strippedTitle ||
        strippedText.includes(strippedTitle) ||
        strippedTitle.includes(strippedText)
      )
    })
    .sort((left, right) => {
      const leftTitle = getJapaneseTitle(left).length
      const rightTitle = getJapaneseTitle(right).length
      if (rightTitle !== leftTitle) return rightTitle - leftTitle
      return (right.level ?? 0) - (left.level ?? 0)
    })
}

function collectAncestorSlugs(
  lookup: LocationCategoryLookup,
  doc: ExistingLocationCategoryDoc,
): string[] {
  const fullPath = normalizeText(doc.full_path ?? '')
  if (!fullPath) return []

  const parts = fullPath
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)

  const slugs: string[] = []
  for (let index = 3; index <= parts.length; index += 1) {
    const prefix = parts.slice(0, index).join('/')
    const ancestor = lookup.byFullPath.get(prefix)
    if (!ancestor?.slug) continue
    slugs.push(ancestor.slug)
  }

  return slugs
}

function resolveLocationCategorySlugsFromAddress(
  address: MergedStoreSeedUnit['store']['address'],
  lookup: LocationCategoryLookup,
): string[] {
  const addressJa = address?.ja ?? {}
  const addressKo = address?.ko ?? {}
  const addressEn = address?.en ?? {}

  const regionCandidates = [
    addressJa.address_region,
    addressKo.address_region,
    addressEn.address_region,
  ].filter((value): value is string => Boolean(normalizeText(value)))
  const localityCandidates = [
    addressJa.address_locality,
    addressKo.address_locality,
    addressEn.address_locality,
  ].filter((value): value is string => Boolean(normalizeText(value)))
  const streetCandidates = [
    addressJa.street_address,
    addressKo.street_address,
    addressEn.street_address,
  ].filter((value): value is string => Boolean(normalizeText(value)))

  const selected = new Set<string>()

  const addDoc = (doc?: ExistingLocationCategoryDoc | null) => {
    if (!doc?.slug) return
    for (const slug of collectAncestorSlugs(lookup, doc)) {
      selected.add(slug)
    }
    selected.add(doc.slug)
  }

  for (const region of regionCandidates) {
    const prefectureMatch = getNormalizedCategoryCandidates(lookup, {
      kind: 'prefecture',
      text: region,
    })[0]
    if (prefectureMatch) {
      addDoc(prefectureMatch)
      break
    }
  }

  for (const locality of localityCandidates) {
    const cityMatch = getNormalizedCategoryCandidates(lookup, {
      kind: 'city',
      text: locality,
    })[0]
    if (cityMatch) {
      addDoc(cityMatch)
      break
    }
  }

  for (const locality of localityCandidates) {
    const wardMatch = getNormalizedCategoryCandidates(lookup, {
      kind: 'ward',
      text: locality,
    })[0]
    if (wardMatch) {
      addDoc(wardMatch)
      break
    }
  }

  const districtMatches = streetCandidates.flatMap((street) =>
    getNormalizedCategoryCandidates(lookup, {
      kind: 'district',
      text: street,
    }),
  )

  for (const match of districtMatches.slice(0, 3)) {
    addDoc(match)
  }

  return Array.from(selected)
}

async function loadLocationCategoryIndex(
  payload: Payload,
): Promise<LocationCategoryLookup> {
  const result = await payload.find({
    collection: 'location-categories',
    depth: 0,
    limit: 1000,
    overrideAccess: true,
    pagination: false,
  })

  const all = (Array.isArray(result.docs) ? result.docs : [])
    .filter((doc): doc is NonNullable<typeof doc> => Boolean(doc))
    .map((doc) => {
      const rawId = (doc as ExistingLocationCategoryDoc).id
      const id = toNumberId(rawId)
      if (id == null) return null

      const normalizedDoc: ExistingLocationCategoryDoc = {
        id,
        full_path: normalizeText((doc as ExistingLocationCategoryDoc).full_path),
        kind: normalizeText((doc as ExistingLocationCategoryDoc).kind) || null,
        level:
          typeof (doc as ExistingLocationCategoryDoc).level === 'number'
            ? (doc as ExistingLocationCategoryDoc).level
            : Number((doc as ExistingLocationCategoryDoc).level ?? 0),
        slug: normalizeText((doc as ExistingLocationCategoryDoc).slug),
        title: (doc as ExistingLocationCategoryDoc).title ?? null,
      }

      return normalizedDoc
    })
    .filter((doc): doc is ExistingLocationCategoryDoc => Boolean(doc))

  const byFullPath = new Map<string, ExistingLocationCategoryDoc>()
  const byId = new Map<string, ExistingLocationCategoryDoc>()
  const bySlug = new Map<string, ExistingLocationCategoryDoc>()

  for (const doc of all) {
    if (doc.full_path) {
      byFullPath.set(doc.full_path, doc)
    }
    byId.set(String(doc.id), doc)
    if (doc.slug) {
      bySlug.set(doc.slug, doc)
    }
  }

  return {
    all,
    byFullPath,
    byId,
    bySlug,
  }
}

async function loadGenreMap(
  payload: Payload,
  units: MergedStoreSeedUnit[],
): Promise<Map<string, number>> {
  const slugs = Array.from(
    new Set(
      units.flatMap((unit) =>
        unit.store.genres.map((genre) => buildGenreSlug(genre)),
      ),
    ),
  )

  if (slugs.length === 0) {
    return new Map()
  }

  const result = await payload.find({
    collection: GENRES_COLLECTION,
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
        slug: normalizeText((doc as ExistingGenreDoc).slug),
      }))
      .filter(
        (doc): doc is { id: number; slug: string } =>
          doc.id != null && Boolean(doc.slug),
      )
      .map((doc) => [doc.slug, doc.id]),
  )
}

async function upsertGenresForStore(args: {
  existingGenreMap: Map<string, number>
  genres: string[]
  payload: Payload
  req: PayloadRequest
}): Promise<number[]> {
  const nextGenreIds: number[] = []

  for (const genre of args.genres) {
    const title = normalizeText(genre)
    if (!title) continue

    const slug = buildGenreSlug(title)
    let genreId = args.existingGenreMap.get(slug) ?? null

    if (genreId == null) {
      const persisted = await args.payload.create({
        collection: GENRES_COLLECTION,
        data: {
          descript: { en: '', ja: '', ko: '' },
          slug,
          title: { en: '', ja: title, ko: '' },
        },
        draft: false,
        depth: 0,
        overrideAccess: true,
        req: args.req,
      })
      genreId = toRequiredNumberId(persisted.id, `genre:${slug}`)
      args.existingGenreMap.set(slug, genreId)
    }

    nextGenreIds.push(genreId)
  }

  return dedupeNumberIds(nextGenreIds)
}

async function upsertPaymentsForStore(args: {
  payload: Payload
  payments: MergedStoreSeedUnit['payments']
  req: PayloadRequest
}): Promise<number[]> {
  const existing = await args.payload.find({
    collection: PAYMENTS_COLLECTION,
    depth: 0,
    limit: 1000,
    overrideAccess: true,
    pagination: false,
  })

  const existingByKey = new Map(
    existing.docs.map(
      (doc) =>
        [
          buildPaymentMatchKey(doc as ExistingPaymentDoc),
          doc as ExistingPaymentDoc,
        ] as const,
    ),
  )
  const nextIds: number[] = []

  for (const payment of args.payments) {
    const type = normalizeText(payment.type)
    const value = normalizeText(payment.value)
    if (!type || !value) continue

    const data = {
      descript: normalizeText(payment.descript),
      type,
      value,
    }
    const matchKey = buildPaymentSeedMatchKey(payment)
    const existingDoc = existingByKey.get(matchKey)
    const persisted = existingDoc
      ? await args.payload.update({
          collection: PAYMENTS_COLLECTION,
          id: existingDoc.id,
          data,
          depth: 0,
          overrideAccess: true,
          req: args.req,
        })
      : await args.payload.create({
          collection: PAYMENTS_COLLECTION,
          data,
          draft: false,
          depth: 0,
          overrideAccess: true,
          req: args.req,
        })

    nextIds.push(toRequiredNumberId(persisted.id, `payment:${matchKey}`))
  }

  return dedupeNumberIds(nextIds)
}

async function upsertStoreOpeningHoursForStore(args: {
  currentIds: number[]
  openingHours: MergedStoreSeedUnit['storeOpeningHours']
  payload: Payload
  req: PayloadRequest
  storeId: number
}): Promise<number[]> {
  const existingDocs = await loadExistingDocsByIds<ExistingStoreOpeningHourDoc>(
    args.payload,
    STORE_OPENING_HOURS_COLLECTION,
    args.currentIds,
  )
  const existingByKey = new Map(
    existingDocs.map((doc) => [buildOpeningHourMatchKey(doc), doc]),
  )
  const nextIds: number[] = []

  for (const openingHour of args.openingHours) {
    const matchKey = buildOpeningHourSeedMatchKey(openingHour)
    const dayOfWeek = normalizeStoreDayOfWeek(openingHour.dayOfWeek)
    if (!dayOfWeek) continue
    const data = {
      closed: Boolean(openingHour.closed),
      close_time: normalizeText(openingHour.closeTime),
      day_of_week: dayOfWeek,
      last_order: {
        drink: normalizeText(openingHour.lastOrder.drink) ?? '',
        food: normalizeText(openingHour.lastOrder.food) ?? '',
      },
      open_time: normalizeText(openingHour.openTime),
      present_title: buildStoreOpeningHourPresentTitle(dayOfWeek),
      store: args.storeId,
    }
    const existingDoc = existingByKey.get(matchKey)
    const persisted = (
      existingDoc
        ? await args.payload.update({
            collection: STORE_OPENING_HOURS_COLLECTION,
            id: existingDoc.id,
            data,
            depth: 0,
            overrideAccess: true,
            req: args.req,
          })
        : await args.payload.create({
            collection: STORE_OPENING_HOURS_COLLECTION,
            data,
            draft: false,
            depth: 0,
            overrideAccess: true,
            req: args.req,
          })
    ) as StoreOpeningHour

    nextIds.push(toRequiredNumberId(persisted.id, `opening-hour:${matchKey}`))
  }

  return dedupeNumberIds(nextIds)
}

async function upsertStoreSpecialHoursForStore(args: {
  currentIds: number[]
  payload: Payload
  req: PayloadRequest
  specialHours: MergedStoreSeedUnit['storeSpecialHours']
  storeId: number
}): Promise<number[]> {
  const existingDocs = await loadExistingDocsByIds<ExistingStoreSpecialHourDoc>(
    args.payload,
    STORE_SPECIAL_HOURS_COLLECTION,
    args.currentIds,
  )
  const existingByKey = new Map(
    existingDocs.map((doc) => [buildSpecialHourMatchKey(doc), doc]),
  )
  const nextIds: number[] = []

  for (const specialHour of args.specialHours) {
    const matchKey = buildSpecialHourSeedMatchKey(specialHour)
    const data = {
      closed: Boolean(specialHour.closed),
      close_time: normalizeText(specialHour.closeTime),
      day_of_week: specialHour.dayOfWeek,
      last_order: normalizeText(specialHour.lastOrder),
      open_time: normalizeText(specialHour.openTime),
      store: args.storeId,
    }
    const existingDoc = existingByKey.get(matchKey)
    const persisted = (
      existingDoc
        ? await args.payload.update({
            collection: STORE_SPECIAL_HOURS_COLLECTION,
            id: existingDoc.id,
            data,
            depth: 0,
            overrideAccess: true,
            req: args.req,
          })
        : await args.payload.create({
            collection: STORE_SPECIAL_HOURS_COLLECTION,
            data,
            draft: false,
            depth: 0,
            overrideAccess: true,
            req: args.req,
          })
    ) as StoreSpecialHour

    nextIds.push(toRequiredNumberId(persisted.id, `special-hour:${matchKey}`))
  }

  return dedupeNumberIds(nextIds)
}

async function upsertStorePriceRangesForStore(args: {
  currentIds: number[]
  payload: Payload
  priceRanges: MergedStoreSeedUnit['storePriceRange']
  req: PayloadRequest
  storeId: number
}): Promise<number[]> {
  const existingDocs = await loadExistingDocsByIds<ExistingStorePriceRangeDoc>(
    args.payload,
    STORE_PRICE_RANGE_COLLECTION,
    args.currentIds,
  )
  const existingByKey = new Map(
    existingDocs.map((doc) => [buildPriceRangeMatchKey(doc), doc]),
  )
  const nextIds: number[] = []

  for (const priceRange of args.priceRanges) {
    if (priceRange.priceLevel == null) continue
    const vote =
      typeof priceRange.vote === 'number' && Number.isFinite(priceRange.vote)
        ? priceRange.vote
        : 0
    if (vote <= 0) continue

    const matchKey = buildPriceRangeSeedMatchKey(priceRange)
    const data = {
      max_price: priceRange.maxPrice,
      min_price: priceRange.minPrice,
      order: priceRange.order,
      price_level: priceRange.priceLevel,
      store: args.storeId,
      vote,
    }
    const existingDoc = existingByKey.get(matchKey)
    const persisted = (
      existingDoc
        ? await args.payload.update({
            collection: STORE_PRICE_RANGE_COLLECTION,
            id: existingDoc.id,
            data,
            depth: 0,
            overrideAccess: true,
            req: args.req,
          })
        : await args.payload.create({
            collection: STORE_PRICE_RANGE_COLLECTION,
            data,
            draft: false,
            depth: 0,
            overrideAccess: true,
            req: args.req,
          })
    ) as StorePriceRange

    nextIds.push(toRequiredNumberId(persisted.id, `price-range:${matchKey}`))
  }

  return dedupeNumberIds(nextIds)
}

async function upsertRatingsForStore(args: {
  currentIds: number[]
  payload: Payload
  ratings: MergedStoreSeedUnit['ratings']
  req: PayloadRequest
  storeId: number
}): Promise<number[]> {
  const existingDocs = await loadExistingDocsByIds<ExistingRatingDoc>(
    args.payload,
    RATINGS_COLLECTION,
    args.currentIds,
  )
  const existingByKey = new Map(
    existingDocs.map((doc) => [buildRatingMatchKey(doc), doc]),
  )
  const nextIds: number[] = []

  for (const rating of args.ratings) {
    const type = normalizeText(rating.type)
    if (!type || !isRatingType(type) || rating.ratings == null) continue

    const matchKey = buildRatingSeedMatchKey(rating)
    const data = {
      ratings: rating.ratings,
      section: normalizeText(rating.section),
      store: args.storeId,
      type,
    }
    const existingDoc = existingByKey.get(matchKey)
    const persisted = (
      existingDoc
        ? await args.payload.update({
            collection: RATINGS_COLLECTION,
            id: existingDoc.id,
            data,
            depth: 0,
            overrideAccess: true,
            req: args.req,
          })
        : await args.payload.create({
            collection: RATINGS_COLLECTION,
            data,
            draft: false,
            depth: 0,
            overrideAccess: true,
            req: args.req,
          })
    ) as Rating

    nextIds.push(toRequiredNumberId(persisted.id, `rating:${matchKey}`))
  }

  return dedupeNumberIds(nextIds)
}

async function loadExistingDocsByIds<T extends { id?: number | string | null }>(
  payload: Payload,
  collection: SeedableCollection,
  ids: number[],
): Promise<T[]> {
  if (ids.length === 0) {
    return []
  }

  const result = await payload.find({
    collection,
    depth: 0,
    limit: ids.length,
    overrideAccess: true,
    pagination: false,
    where: {
      id: {
        in: ids,
      },
    },
  })

  return result.docs as unknown as T[]
}

function toLocalizedText(
  value?: {
    en?: string | null
    ja?: string | null
    ko?: string | null
  } | null,
) {
  return {
    en: normalizeText(value?.en) ?? '',
    ja: normalizeText(value?.ja) ?? '',
    ko: normalizeText(value?.ko) ?? '',
  }
}

function normalizeText(value: unknown) {
  if (typeof value !== 'string') return null
  const text = value
    .replaceAll('&nbsp;', ' ')
    .replace(/\u00a0/g, ' ')
    .trim()
  return text.length > 0 ? text : null
}

function computePriceAvgFromRanges(
  ranges: MergedStoreSeedUnit['storePriceRange'],
): string | null {
  if (!Array.isArray(ranges) || ranges.length === 0) return null

  const extractNumbers = (value: string): number[] => {
    const normalized = value
      .replaceAll('&nbsp;', ' ')
      .replace(/\u00a0/g, ' ')
      .replace(/[￥¥,]/g, '')
      .trim()

    return (normalized.match(/\d+/g) ?? [])
      .map((digits) => Number(digits))
      .filter((n) => Number.isFinite(n) && n > 0)
  }

  const parsePriceMin = (value: unknown): number | null => {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value !== 'string') return null
    return extractNumbers(value)[0] ?? null
  }

  const parsePriceMax = (value: unknown): number | null => {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value !== 'string') return null
    const numbers = extractNumbers(value)
    return numbers.length ? (numbers[numbers.length - 1] ?? null) : null
  }

  // Prefer "cheaper-looking" output: pick the most-voted MIN bucket,
  // and bias to the lower bucket on ties.
  const bucketWeights = new Map<number, number>()
  const baseWeight = ranges.length

  const bucketMinsSorted = (() => {
    const mins = new Set<number>()
    for (const range of ranges) {
      const minRaw = (range as any)?.minPrice
      const maxRaw = (range as any)?.maxPrice
      const min = parsePriceMin(minRaw)
      if (!min || min <= 0) continue
      const max =
        parsePriceMax(maxRaw) ??
        (typeof minRaw === 'string' ? parsePriceMax(minRaw) : null) ??
        min
      const normalizedMin = Math.min(min, max)
      const bucketMin = Math.floor(normalizedMin / 1000) * 1000
      mins.add(bucketMin)
    }
    return Array.from(mins).sort((a, b) => a - b)
  })()

  const bonusByBucketMin = new Map<number, number>()
  for (const [index, bucketMin] of bucketMinsSorted.entries()) {
    // Cheaper buckets get extra weight: +0.25 per step closer to the minimum.
    const stepsFromMin = index
    const bonus = 0.25 * (bucketMinsSorted.length - 1 - stepsFromMin)
    bonusByBucketMin.set(bucketMin, bonus)
  }

  for (const range of ranges) {
    const minRaw = (range as any)?.minPrice
    const maxRaw = (range as any)?.maxPrice

    // Some crawlers store "￥3,000～￥3,999" in min_price; support that too.
    const min = parsePriceMin(minRaw)
    if (!min || min <= 0) continue

    const max =
      parsePriceMax(maxRaw) ??
      (typeof minRaw === 'string' ? parsePriceMax(minRaw) : null) ??
      min

    const vote =
      typeof range?.vote === 'number' && Number.isFinite(range.vote)
        ? range.vote
        : 1

    // If the crawler recorded 0 votes, treat it as "no signal" and ignore.
    if (vote <= 0) continue

    const normalizedMin = Math.min(min, max)
    const bucketMin = Math.floor(normalizedMin / 1000) * 1000
    const bias = bonusByBucketMin.get(bucketMin) ?? 0
    const weight = vote * (baseWeight + bias)
    bucketWeights.set(bucketMin, (bucketWeights.get(bucketMin) ?? 0) + weight)
  }

  if (bucketWeights.size === 0) return null

  let pickedMin = 0
  let pickedWeight = -1
  for (const [bucketMin, w] of bucketWeights.entries()) {
    if (w > pickedWeight || (w === pickedWeight && bucketMin < pickedMin)) {
      pickedMin = bucketMin
      pickedWeight = w
    }
  }

  const avgMin = pickedMin
  const avgMax = avgMin + 1000
  return `￥${avgMin.toLocaleString()}～￥${avgMax.toLocaleString()}`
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

function buildGenreSlug(value: string): string {
  const normalized = normalizeText(value) ?? 'genre'
  const slugBase = slugify(normalized)

  if (slugBase.length > 0) {
    return slugBase
  }

  return `genre-${createHash('sha1').update(normalized).digest('hex').slice(0, 12)}`
}

function buildPaymentMatchKey(payment: ExistingPaymentDoc) {
  return [
    normalizeText(payment.type) ?? '',
    normalizeText(payment.value) ?? '',
  ].join('::')
}

function buildPaymentSeedMatchKey(
  payment: MergedStoreSeedUnit['payments'][number],
) {
  return [
    normalizeText(payment.type) ?? '',
    normalizeText(payment.value) ?? '',
  ].join('::')
}

function buildOpeningHourMatchKey(hour: ExistingStoreOpeningHourDoc) {
  const lastOrder = normalizeOpeningHourLastOrder(hour.last_order)
  return [
    normalizeStoreDayOfWeek(hour.day_of_week) ?? '',
    normalizeText(hour.open_time) ?? '',
    normalizeText(hour.close_time) ?? '',
    hour.closed ? '1' : '0',
    lastOrder.food ?? '',
    lastOrder.drink ?? '',
  ].join('::')
}

function buildOpeningHourSeedMatchKey(
  hour: MergedStoreSeedUnit['storeOpeningHours'][number],
) {
  return [
    normalizeText(hour.dayOfWeek) ?? '',
    normalizeText(hour.openTime) ?? '',
    normalizeText(hour.closeTime) ?? '',
    hour.closed ? '1' : '0',
    normalizeText(hour.lastOrder.food) ?? '',
    normalizeText(hour.lastOrder.drink) ?? '',
  ].join('::')
}

function buildSpecialHourMatchKey(hour: ExistingStoreSpecialHourDoc) {
  return [
    hour.day_of_week == null ? '' : String(hour.day_of_week),
    normalizeText(hour.open_time) ?? '',
    normalizeText(hour.close_time) ?? '',
    hour.closed ? '1' : '0',
    normalizeText(hour.last_order) ?? '',
  ].join('::')
}

function buildSpecialHourSeedMatchKey(
  hour: MergedStoreSeedUnit['storeSpecialHours'][number],
) {
  return [
    hour.dayOfWeek == null ? '' : String(hour.dayOfWeek),
    normalizeText(hour.openTime) ?? '',
    normalizeText(hour.closeTime) ?? '',
    hour.closed ? '1' : '0',
    normalizeText(hour.lastOrder) ?? '',
  ].join('::')
}

function buildPriceRangeMatchKey(range: ExistingStorePriceRangeDoc) {
  return [
    range.price_level == null ? '' : String(range.price_level),
    range.min_price == null ? '' : String(range.min_price),
    range.max_price == null ? '' : String(range.max_price),
    range.order == null ? '' : String(range.order),
  ].join('::')
}

function buildPriceRangeSeedMatchKey(
  range: MergedStoreSeedUnit['storePriceRange'][number],
) {
  return [
    range.priceLevel == null ? '' : String(range.priceLevel),
    range.minPrice == null ? '' : String(range.minPrice),
    range.maxPrice == null ? '' : String(range.maxPrice),
    range.order == null ? '' : String(range.order),
  ].join('::')
}

function buildRatingMatchKey(rating: ExistingRatingDoc) {
  return [
    normalizeText(rating.type) ?? '',
    normalizeText(rating.section) ?? '',
  ].join('::')
}

function buildRatingSeedMatchKey(
  rating: MergedStoreSeedUnit['ratings'][number],
) {
  return [
    normalizeText(rating.type) ?? '',
    normalizeText(rating.section) ?? '',
  ].join('::')
}

function normalizeOpeningHourLastOrder(value: unknown): {
  drink: string | null
  food: string | null
} {
  if (!value || typeof value !== 'object') {
    return { drink: null, food: null }
  }

  const lastOrder = value as { drink?: unknown; food?: unknown }
  return {
    drink: normalizeText(lastOrder.drink),
    food: normalizeText(lastOrder.food),
  }
}

function normalizeStoreDayOfWeek(value: unknown): StoreDayOfWeek | null {
  if (typeof value !== 'string') return null

  const day = value.trim()
  if (/^[0-9]$/.test(day)) {
    return day as StoreDayOfWeek
  }

  return null
}

function isRatingType(value: string): value is RatingType {
  return [
    'cost_performance',
    'drink',
    'food',
    'mood',
    'sevice',
    'total',
  ].includes(value)
}

function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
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
}> {
  if (args.images.length === 0) {
    return {
      imageIds: [],
    }
  }

  const sources = args.images.map((image, index) =>
    buildStoreImageSource(args.store.storeDirName, image, index),
  )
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

  const primaryIndex = (() => {
    const googleIndex = args.images.findIndex((img) =>
      img.relativePath.startsWith('google/'),
    )
    return googleIndex >= 0 ? googleIndex : 0
  })()
  const imageIds: number[] = []

  for (const [index, image] of args.images.entries()) {
    const source = buildStoreImageSource(args.store.storeDirName, image, index)
    const isPrimary = index === primaryIndex
    const imageType = 'gallery' as const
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

    const uploadFilePath = await createUniqueSeedUploadFilePath(
      image.absolutePath,
      source,
    )
    const existingDoc = existingBySource.get(source)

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

      const persistedId = toRequiredNumberId(
        persisted.id,
        `store-image:${source}`,
      )
      imageIds.push(persistedId)
    } finally {
      await cleanupPreparedUploadFile(uploadFilePath)
    }
  }

  return {
    imageIds,
  }
}

function buildStoreImageSource(
  storeDirName: string,
  image: ImportAssetRef,
  index: number,
) {
  return `crawler::${storeDirName}::main::${image.relativePath}::${index}`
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

function buildStoreOpeningHourPresentTitle(dayOfWeek: StoreDayOfWeek): string {
  switch (dayOfWeek) {
    case '0':
      return 'Sunday'
    case '1':
      return 'Monday'
    case '2':
      return 'Tuesday'
    case '3':
      return 'Wednesday'
    case '4':
      return 'Thursday'
    case '5':
      return 'Friday'
    case '6':
      return 'Saturday'
    case '7':
      return 'Holiday'
    case '8':
      return 'Before Holiday'
    case '9':
      return 'After Holiday'
    default:
      return 'Opening Hour'
  }
}

function buildStorePresentTitle(unit: MergedStoreSeedUnit): string {
  return (
    normalizeText(unit.store.name.ja) ??
    normalizeText(unit.store.name.en) ??
    normalizeText(unit.store.name.ko) ??
    unit.store.slug
  )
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

function dedupeNumberIds(values: number[]): number[] {
  return Array.from(new Set(values.map((value) => Number(value)))).filter(
    (value) => Number.isFinite(value),
  )
}

function toRequiredNumberId(value: unknown, label: string): number {
  const id = toNumberId(value)
  if (id == null) {
    throw new Error(`Invalid numeric id for ${label}`)
  }

  return id
}
