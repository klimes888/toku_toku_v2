import { tenantWhere } from '@repo/database'
import type { Access, FieldHook } from 'payload'
import { logAccessTrace, traceAccessStep } from './access-trace'
import { isSystemAdmin } from './roles'

type TenantRequestLike = {
  user?: unknown
  headers?: unknown
  query?: unknown
  payload?: {
    find?: unknown
  }
  __publicTenantIdCache?: string | null
  __tenantDocCache?: Record<string, TenantDocLike | null>
} | null

type TenantDocLike = {
  id?: string | number | null
  tenant_id?: string | null
}

export type TenantValueLike = string | number | TenantDocLike | null | undefined

function getHeaderValue(headers: unknown, name: string): string | null {
  if (!headers) {
    return null
  }

  if (typeof Headers !== 'undefined' && headers instanceof Headers) {
    return headers.get(name)
  }

  if (typeof headers === 'object' && headers !== null) {
    const record = headers as Record<string, unknown>
    const direct = record[name] ?? record[name.toLowerCase()]

    if (typeof direct === 'string' && direct.length > 0) {
      return direct
    }

    if (Array.isArray(direct) && typeof direct[0] === 'string') {
      return direct[0]
    }
  }

  return null
}

function getQueryValue(query: unknown, name: string): string | null {
  if (!query || typeof query !== 'object') {
    return null
  }

  const record = query as Record<string, unknown>
  const value = record[name]

  if (typeof value === 'string' && value.length > 0) {
    return value
  }

  if (Array.isArray(value) && typeof value[0] === 'string') {
    return value[0]
  }

  return null
}

function getEmbeddedTenantKey(value: TenantValueLike): string | null {
  if (typeof value === 'object' && value !== null) {
    return typeof value.tenant_id === 'string' && value.tenant_id.length > 0
      ? value.tenant_id
      : null
  }

  return null
}

function getEmbeddedTenantDocId(
  value: TenantValueLike,
): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') {
    return value
  }

  if (typeof value === 'object' && value !== null) {
    const maybeId = value.id
    return typeof maybeId === 'string' || typeof maybeId === 'number'
      ? maybeId
      : null
  }

  return null
}

export function getAuthenticatedTenantId(
  req: TenantRequestLike,
): string | null {
  if (!req || typeof req.user !== 'object' || req.user === null) {
    return null
  }

  const maybeTenantUser = req.user as { tenant_id?: string | null }
  return maybeTenantUser.tenant_id ?? null
}

function getPublicTenantIdHint(req: TenantRequestLike): string | null {
  return (
    getHeaderValue(req?.headers, 'x-tenant-id') ??
    getQueryValue(req?.query, 'tenant_id')
  )
}

function getPublicTenantSlugHint(req: TenantRequestLike): string | null {
  return (
    getHeaderValue(req?.headers, 'x-tenant-slug') ??
    getHeaderValue(req?.headers, 'x-tenant') ??
    getQueryValue(req?.query, 'tenant_slug') ??
    getQueryValue(req?.query, 'tenant')
  )
}

export async function getPublicTenantId(
  req: TenantRequestLike,
): Promise<string | null> {
  if (req && '__publicTenantIdCache' in req) {
    logAccessTrace(req, 'tenant-access.getPublicTenantId:cache-hit', {
      tenantId: req.__publicTenantIdCache ?? null,
    })
    return req.__publicTenantIdCache ?? null
  }

  const directTenantId = getPublicTenantIdHint(req)
  if (directTenantId) {
    if (req) {
      req.__publicTenantIdCache = directTenantId
    }
    return directTenantId
  }

  const tenantSlug = getPublicTenantSlugHint(req)
  if (!tenantSlug || typeof req?.payload?.find !== 'function') {
    if (req) {
      req.__publicTenantIdCache = null
    }
    return null
  }

  const find = req.payload.find as (args: {
    collection: string
    where: { slug: { equals: string } }
    limit: number
    depth: number
    overrideAccess: boolean
    pagination: boolean
  }) => Promise<{ docs?: Array<{ tenant_id?: string | null }> }>

  const result = await traceAccessStep({
    req,
    stage: 'tenant-access.getPublicTenantId.findTenantBySlug',
    details: {
      tenantSlug,
    },
    run: () =>
      find({
        collection: 'tenants',
        where: {
          slug: {
            equals: tenantSlug,
          },
        },
        limit: 1,
        depth: 0,
        overrideAccess: true,
        pagination: false,
      }),
  })

  const tenantId = result.docs?.[0]?.tenant_id ?? null
  req.__publicTenantIdCache = tenantId
  return tenantId
}

function getTenantCacheKey(value: TenantValueLike): string | null {
  if (typeof value === 'string') {
    return `string:${value}`
  }

  if (typeof value === 'number') {
    return `number:${value}`
  }

  if (typeof value === 'object' && value !== null) {
    const tenantId =
      typeof value.tenant_id === 'string' && value.tenant_id.length > 0
        ? value.tenant_id
        : null
    const id =
      typeof value.id === 'string' || typeof value.id === 'number'
        ? String(value.id)
        : null

    if (tenantId && id) {
      return `object:${id}:${tenantId}`
    }

    if (tenantId) {
      return `object-tenant:${tenantId}`
    }

    if (id) {
      return `object-id:${id}`
    }
  }

  return null
}

export async function resolveTenantDoc(
  req: TenantRequestLike,
  value: TenantValueLike,
): Promise<TenantDocLike | null> {
  const cacheKey = getTenantCacheKey(value)
  if (req && cacheKey) {
    req.__tenantDocCache ??= {}
    if (cacheKey in req.__tenantDocCache) {
      logAccessTrace(req, 'tenant-access.resolveTenantDoc:cache-hit', {
        cacheKey,
      })
      return req.__tenantDocCache[cacheKey] ?? null
    }
  }

  const embeddedTenantKey = getEmbeddedTenantKey(value)
  const embeddedTenantId = getEmbeddedTenantDocId(value)

  if (embeddedTenantKey) {
    const embedded = {
      id: embeddedTenantId,
      tenant_id: embeddedTenantKey,
    }
    if (req && cacheKey) {
      req.__tenantDocCache ??= {}
      req.__tenantDocCache[cacheKey] = embedded
    }
    return embedded
  }

  if (!req?.payload?.find) {
    return null
  }

  const find = req.payload.find as (args: {
    collection: string
    where: unknown
    limit: number
    depth: number
    overrideAccess: boolean
    pagination: boolean
  }) => Promise<{ docs?: TenantDocLike[] }>

  if (embeddedTenantId != null) {
    const byId = await traceAccessStep({
      req,
      stage: 'tenant-access.resolveTenantDoc.findById',
      details: {
        tenantDocId: embeddedTenantId,
      },
      run: () =>
        find({
          collection: 'tenants',
          where: {
            id: {
              equals: embeddedTenantId,
            },
          },
          limit: 1,
          depth: 0,
          overrideAccess: true,
          pagination: false,
        }),
    })

    if (byId.docs?.[0]) {
      if (cacheKey) {
        req.__tenantDocCache ??= {}
        req.__tenantDocCache[cacheKey] = byId.docs[0]
      }
      return byId.docs[0]
    }
  }

  if (typeof value === 'string' && value.length > 0) {
    const byTenantKey = await traceAccessStep({
      req,
      stage: 'tenant-access.resolveTenantDoc.findByTenantKey',
      details: {
        tenantKey: value,
      },
      run: () =>
        find({
          collection: 'tenants',
          where: {
            tenant_id: {
              equals: value,
            },
          },
          limit: 1,
          depth: 0,
          overrideAccess: true,
          pagination: false,
        }),
    })

    if (byTenantKey.docs?.[0]) {
      if (cacheKey) {
        req.__tenantDocCache ??= {}
        req.__tenantDocCache[cacheKey] = byTenantKey.docs[0]
      }
      return byTenantKey.docs[0]
    }
  }

  if (cacheKey) {
    req.__tenantDocCache ??= {}
    req.__tenantDocCache[cacheKey] = null
  }
  return null
}

export async function resolveTenantKey(
  req: TenantRequestLike,
  value: TenantValueLike,
): Promise<string | null> {
  if (typeof value === 'string' && value.length > 0) {
    const resolved = await resolveTenantDoc(req, value)
    return resolved?.tenant_id ?? value
  }

  const resolved = await resolveTenantDoc(req, value)
  return resolved?.tenant_id ?? null
}

export async function resolveTenantDocId(
  req: TenantRequestLike,
  value: TenantValueLike,
): Promise<string | number | null> {
  const resolved = await resolveTenantDoc(req, value)
  const maybeId = resolved?.id

  if (typeof maybeId === 'string' || typeof maybeId === 'number') {
    return maybeId
  }

  return typeof value === 'string' || typeof value === 'number' ? value : null
}

export async function getRequestTenantId(
  req: TenantRequestLike,
): Promise<string | null> {
  return getAuthenticatedTenantId(req) ?? getPublicTenantId(req)
}

function shouldBypassTenantFieldSync(
  req: TenantRequestLike,
  value: unknown,
): value is string {
  return isSystemAdmin(req) && typeof value === 'string' && value.length > 0
}

export const tenantReadAccess: Access = async ({ req }) => {
  const tenantId = await getRequestTenantId(req)

  if (!tenantId) {
    logAccessTrace(req, 'tenant-access.tenantReadAccess:deny', {
      reason: 'missing-tenant-hint',
      tenantIdHeader: getHeaderValue(req?.headers, 'x-tenant-id'),
      tenantSlugHeader: getHeaderValue(req?.headers, 'x-tenant-slug'),
      tenantHeader: getHeaderValue(req?.headers, 'x-tenant'),
      tenantIdQuery: getQueryValue(req?.query, 'tenant_id'),
      tenantSlugQuery:
        getQueryValue(req?.query, 'tenant_slug') ??
        getQueryValue(req?.query, 'tenant'),
    })
    return false
  }

  logAccessTrace(req, 'tenant-access.tenantReadAccess:allow', {
    tenantId,
  })

  return tenantWhere(tenantId)
}

export const tenantCreateAccess: Access = ({ req }) => {
  const tenantId = getAuthenticatedTenantId(req)
  return Boolean(tenantId) || isSystemAdmin(req)
}

export const tenantBootstrapAccess: Access = ({ req }) => {
  const tenantId = getAuthenticatedTenantId(req)
  return Boolean(tenantId) || isSystemAdmin(req)
}

export const syncTenantField: FieldHook = ({ req, value }) => {
  if (shouldBypassTenantFieldSync(req, value)) {
    return value
  }

  return getAuthenticatedTenantId(req) ?? value
}
