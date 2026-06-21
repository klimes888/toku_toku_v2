import type { Endpoint } from 'payload'
import { sql } from '@payloadcms/db-postgres/drizzle'
import type { FeatureUser } from '@/payload-types'

import {
  stores as storesTable,
} from '@/payload-generated-schema'
import { rewritePublicImageUrls } from '@/lib/public-image-url'
import {
  calculateStoreMatchScore,
  getFeatureStoreMatchVector,
  getFeatureUserMatchVector,
} from '../engines/match-vector'

function readInt(value: string | null, fallback: number): number {
  if (!value) return fallback
  const n = Number.parseInt(value, 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

function readString(value: string | null): string | null {
  const v = value?.trim()
  return v ? v : null
}

function parseSort(sortRaw: string | null): {
  columnSql: ReturnType<typeof sql>
  directionSql: ReturnType<typeof sql>
} {
  const normalized = sortRaw?.trim()
  if (normalized === 'latest' || normalized === 'popular' || normalized === 'match') {
    return {
      columnSql: sql`${storesTable.updatedAt}`,
      directionSql: sql.raw('desc'),
    }
  }

  const raw = sortRaw?.trim() || '-updatedAt'
  const desc = raw.startsWith('-')
  const field = (desc ? raw.slice(1) : raw) || 'createdAt'

  const column =
    field === 'createdAt'
      ? storesTable.createdAt
      : field === 'updatedAt'
        ? storesTable.updatedAt
        : field === 'rating'
          ? storesTable.rating
          : storesTable.createdAt

  return {
    columnSql: sql`${column}`,
    directionSql: sql.raw(desc ? 'desc' : 'asc'),
  }
}

function toPayloadSort(sortRaw: string) {
  if (sortRaw === 'latest' || sortRaw === 'popular' || sortRaw === 'match') {
    return '-updatedAt'
  }
  return sortRaw
}

async function getCurrentFeatureUser(
  req: Parameters<Endpoint['handler']>[0],
) {
  if (req.user?.id == null) return null

  const profilesResult = await req.payload.find({
    collection: 'profiles',
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: true,
    req,
    where: {
      user: {
        equals: Number(req.user.id),
      },
    },
  })

  const profile = profilesResult.docs?.[0]
  const profileId =
    typeof profile?.id === 'number' || typeof profile?.id === 'string'
      ? profile.id
      : null
  if (profileId == null) return null

  const featureUsersResult = await req.payload.find({
    collection: 'feature_users',
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: true,
    req,
    sort: '-updatedAt',
    where: {
      profile: {
        equals: profileId,
      },
    },
  })

  const featureUser = featureUsersResult.docs?.[0]
  if (!featureUser) return null

  return {
    match_vector: (featureUser as FeatureUser).match_vector,
  }
}

async function getSortedStoreIdsByMatch(args: {
  req: Parameters<Endpoint['handler']>[0]
  ids: Array<number | string>
}) {
  const featureUser = await getCurrentFeatureUser(args.req)
  const userVector = getFeatureUserMatchVector(
    featureUser as Pick<FeatureUser, 'match_vector'> | null,
  )
  if (Object.keys(userVector).length === 0) {
    return {
      ids: args.ids,
      matchScoreById: new Map<string, number>(),
    }
  }

  const featureStores = await args.req.payload.find({
    collection: 'feature_stores',
    depth: 0,
    limit: args.ids.length,
    pagination: false,
    overrideAccess: true,
    req: args.req,
    where: {
      store: {
        in: args.ids as any,
      },
    },
  })

  const scoreById = new Map<string, number>()
  for (const featureStore of featureStores.docs ?? []) {
    const storeValue = (featureStore as any)?.store
    const storeId =
      typeof storeValue === 'number' || typeof storeValue === 'string'
        ? String(storeValue)
        : typeof storeValue === 'object' && storeValue?.id != null
          ? String(storeValue.id)
          : null

    if (!storeId) continue

    const storeVector = getFeatureStoreMatchVector(featureStore as any)
    const score = calculateStoreMatchScore({
      userVector,
      storeVector,
    })
    if (score != null) {
      scoreById.set(storeId, score)
    }
  }

  const sortedIds = [...args.ids].sort((left, right) => {
    const leftScore = scoreById.get(String(left)) ?? -1
    const rightScore = scoreById.get(String(right)) ?? -1
    if (rightScore !== leftScore) return rightScore - leftScore
    return Number(left) - Number(right)
  })

  return {
    ids: sortedIds,
    matchScoreById: scoreById,
  }
}

function buildSearchWhere(pattern: string) {
  return sql`(
    (${storesTable.search_text} ->> 'ko') ILIKE ${pattern}
    OR (${storesTable.search_text} ->> 'ja') ILIKE ${pattern}
    OR (${storesTable.search_text} ->> 'en') ILIKE ${pattern}
    OR ${storesTable.present_title} ILIKE ${pattern}
  )`
}

export const publicStoresListEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public',
  method: 'get',
  handler: async (req) => {
    if (!req?.url) throw Error('store public no url')

    const url = new URL(req.url)
    const page = readInt(url.searchParams.get('page'), 1)
    const limit = readInt(url.searchParams.get('limit'), 20)
    const sort = readString(url.searchParams.get('sort')) ?? 'latest'
    const search =
      readString(url.searchParams.get('search')) ??
      readString(url.searchParams.get('q'))
    const isMatchSort = sort === 'match'
    // No search: use Payload query directly (still overrideAccess=true).
    if (!search && !isMatchSort) {
      const result = await req.payload.find({
        collection: 'stores',
        page,
        limit,
        sort: toPayloadSort(sort),
        depth: 1,
        overrideAccess: true,
        req,
      })
      return Response.json(
        {
          ...result,
          docs: rewritePublicImageUrls(result.docs),
        },
        { status: 200 },
      )
    }

    // Search / match sort: use raw SQL so match ordering can reorder ids in memory.
    const offset = (page - 1) * limit
    const { columnSql, directionSql } = parseSort(sort)
    const whereSql = search ? buildSearchWhere(`%${search}%`) : sql`true`

    const db = req.payload.db?.drizzle
    if (!db) {
      return Response.json(
        {
          message: 'Database adapter is not ready (missing drizzle instance).',
        },
        { status: 500 },
      )
    }

    const countRows = await db.execute(
      sql`SELECT COUNT(*)::int as count FROM ${storesTable} WHERE ${whereSql}`,
    )
    const totalDocs = Number(countRows?.rows?.[0]?.count ?? 0)
    const totalPages = Math.max(1, Math.ceil(totalDocs / limit))

    const idRows = await db.execute(
      sql`SELECT ${storesTable.id} as id
          FROM ${storesTable}
          WHERE ${whereSql}
          ORDER BY ${columnSql} ${directionSql}`,
    )

    const allIds = (idRows?.rows ?? [])
      .map((r: any) => r?.id)
      .filter((v: any) => typeof v === 'number' || typeof v === 'string')
    const { ids: sortedIds, matchScoreById } = isMatchSort
      ? await getSortedStoreIdsByMatch({
          req,
          ids: allIds,
        })
      : {
          ids: allIds,
          matchScoreById: new Map<string, number>(),
        }
    const ids = sortedIds.slice(offset, offset + limit)
    if (ids.length === 0) {
      return Response.json(
        {
          docs: [],
          totalDocs,
          limit,
          totalPages,
          page,
          pagingCounter: offset + 1,
          hasPrevPage: page > 1,
          hasNextPage: page < totalPages,
          prevPage: page > 1 ? page - 1 : null,
          nextPage: page < totalPages ? page + 1 : null,
        },
        { status: 200 },
      )
    }

    const docsResult = await req.payload.find({
      collection: 'stores',
      where: { id: { in: ids as any } },
      limit: ids.length,
      pagination: false,
      depth: 1,
      overrideAccess: true,
      req,
    })
    // Keep the same order as the raw SQL ID list.
    const order = new Map<string, number>()
    ids.forEach((id: any, i: number) => order.set(String(id), i))
    const docs = (docsResult.docs ?? []).slice().sort((a: any, b: any) => {
      return (order.get(String(a.id)) ?? 0) - (order.get(String(b.id)) ?? 0)
    })
    const docsWithMatch = docs.map((doc: any) => {
      const match_score = matchScoreById.get(String(doc.id))
      return match_score == null ? doc : { ...doc, match_score }
    })

    return Response.json(
      {
        ...docsResult,
        docs: rewritePublicImageUrls(docsWithMatch),
        totalDocs,
        limit,
        totalPages,
        page,
        pagingCounter: offset + 1,
        hasPrevPage: page > 1,
        hasNextPage: page < totalPages,
        prevPage: page > 1 ? page - 1 : null,
        nextPage: page < totalPages ? page + 1 : null,
      },
      { status: 200 },
    )
  },
}

export const publicStoreByIdEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public/:id',
  method: 'get',
  handler: async (req) => {
    const id = req.routeParams?.id
    if (!id) {
      return Response.json({ message: 'Missing id' }, { status: 400 })
    }

    try {
      const storeId = Number(id)
      const doc = await req.payload.findByID({
        collection: 'stores',
        id: storeId,
        depth: 2,
        overrideAccess: true,
        req,
      })
      return Response.json(rewritePublicImageUrls(doc), { status: 200 })
    } catch (error) {
      // Payload throws for not-found as well; treat as 404 for public API.
      return Response.json(
        {
          message: error instanceof Error ? error.message : 'Not found',
        },
        { status: 404 },
      )
    }
  },
}
