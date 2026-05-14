import {
  getDefaultRoleDefinition,
  getAuthorityLevelRank,
  MANAGED_PERMISSION_RESOURCES,
  type RoleScopeType,
} from './permission-catalog'
import { logAccessTrace, traceAccessStep } from './access-trace'
import { resolveTenantDocId, resolveTenantKey, type TenantValueLike } from './tenant-access'
import type {
  Permission,
  PermissionAction,
  PermissionResource,
} from './permissions'
import { toPermission } from './permissions'
import type { Access, Where } from 'payload'

export const ACCESS_GRANT_STATUSES = ['active', 'invited', 'disabled'] as const

export type AccessGrantStatus = (typeof ACCESS_GRANT_STATUSES)[number]

type PermissionDoc = {
  id?: string | number
  key?: Permission | string | null
}

type RoleDoc = {
  id?: string | number
  key?: string | null
  scope_type?: RoleScopeType | null
  authority_level?: string | null
  rank?: number | null
  status?: 'active' | 'disabled' | null
  permissions?: Array<string | number | PermissionDoc> | null
}

type AccessGrantDoc = {
  id?: string | number
  tenant_id?: string | null
  tenant?: TenantValueLike
  role?: string | number | RoleDoc | null
  status?: AccessGrantStatus | null
  store?: string | number | { id?: string | number | null } | null
  user?: string | number | { id?: string | number | null } | null
}

type ScopedRequestLike = {
  user?: unknown
  payload?: {
    find?: unknown
  }
  __accessGrantsCache?: AccessGrantDoc[]
  __accessContextCache?: AccessContext
  __accessContextPromise?: Promise<AccessContext>
  __grantedStoreIdsCache?: Record<string, Array<string | number>>
  __grantedTenantIdsCache?: Record<string, string[]>
  __tenantScopedStoreIdsCache?: Record<string, Array<string | number>>
  __managedUserIdsForGrantScopeCache?: Array<string | number>
} | null

type AccessContext = {
  grants: AccessGrantDoc[]
  permissionTenantIdsByScope: Record<string, string[]>
  permissionTenantIdsAnyScope: Record<string, string[]>
  permissionStoreIdsByScope: Record<string, Array<string | number>>
  tenantIdsByMaxRank: Record<string, string[]>
  storeIdsByMaxRank: Record<string, Array<string | number>>
}

const tenantScopedCollectionSlugs = [...MANAGED_PERMISSION_RESOURCES] as const
const storeScopedCollectionSlugs = [
  'stores',
  'menus',
  'menu-groups',
  'reviews',
  'images',
  'popular-times',
  'store_opening_hours',
  'store_special_hours',
  'store_price_range',
  'ratings',
  'payments',
  'seats',
] as const satisfies readonly PermissionResource[]

export const TENANT_SCOPED_COLLECTION_SLUGS = tenantScopedCollectionSlugs
export const STORE_SCOPED_COLLECTION_SLUGS = storeScopedCollectionSlugs

const RELATION_SCOPED_COLLECTIONS = new Set<string>([
  'reviews',
  'popular-times',
  'menu-groups',
  'menus',
  'store_price_range',
  'payments',
  'store_opening_hours',
  'store_special_hours',
  'seats',
  'ratings',
  'feature_stores',
])

function getUserId(req: ScopedRequestLike): string | number | null {
  if (!req || typeof req.user !== 'object' || req.user === null) {
    return null
  }

  const user = req.user as { id?: string | number | null }
  return user.id ?? null
}

function normalizeStoreId(
  value: AccessGrantDoc['store'] | unknown,
): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') {
    return value
  }

  if (typeof value === 'object' && value !== null && 'id' in value) {
    const maybeId = (value as { id?: string | number | null }).id
    if (typeof maybeId === 'string' || typeof maybeId === 'number') {
      return maybeId
    }
  }

  return null
}

async function hydrateGrantRoles(
  req: ScopedRequestLike,
  grants: AccessGrantDoc[],
): Promise<void> {
  if (grants.length === 0 || typeof req?.payload?.find !== 'function') {
    return
  }

  const unresolvedRoleIds = [
    ...new Set(
      grants
        .map((grant) => grant.role)
        .filter(
          (role): role is string | number =>
            (typeof role === 'string' || typeof role === 'number') &&
            !getDefaultRoleDefinition(String(role)),
        ),
    ),
  ]

  if (unresolvedRoleIds.length === 0) {
    return
  }

  const find = req.payload.find as (args: {
    collection: string
    where: unknown
    limit: number
    depth: number
    overrideAccess: boolean
    pagination: boolean
  }) => Promise<{ docs?: RoleDoc[] }>

  const roleById = new Map<string, RoleDoc>()

  await Promise.all(
    unresolvedRoleIds.map(async (roleId) => {
      const result = await find({
        collection: 'roles',
        where: {
          id: {
            equals: roleId,
          },
        },
        limit: 1,
        depth: 1,
        overrideAccess: true,
        pagination: false,
      })

      const role = result.docs?.find(
        (candidate): candidate is RoleDoc & { id: string | number } =>
          typeof candidate.id === 'string' || typeof candidate.id === 'number',
      )

      if (role) {
        roleById.set(String(role.id), role)
      }
    }),
  )

  for (const grant of grants) {
    if (typeof grant.role !== 'string' && typeof grant.role !== 'number') {
      continue
    }

    const hydrated = roleById.get(String(grant.role))
    if (hydrated) {
      grant.role = hydrated
    }
  }
}

function normalizeDocId(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') {
    return value
  }

  if (typeof value === 'object' && value !== null && 'id' in value) {
    const maybeId = (value as { id?: string | number | null }).id
    if (typeof maybeId === 'string' || typeof maybeId === 'number') {
      return maybeId
    }
  }

  return null
}

function getData(args: unknown): Record<string, unknown> | null {
  if (!args || typeof args !== 'object' || !('data' in args)) {
    return null
  }

  const data = (args as { data?: unknown }).data
  return data && typeof data === 'object'
    ? (data as Record<string, unknown>)
    : null
}

function normalizeRoleDoc(role: AccessGrantDoc['role']): RoleDoc | null {
  if (typeof role === 'object' && role !== null) {
    return role as RoleDoc
  }

  if (typeof role === 'string') {
    const fallback = getDefaultRoleDefinition(role)
    if (!fallback) {
      return null
    }

    return {
      key: fallback.key,
      scope_type: fallback.scope_type,
      authority_level: fallback.authority_level,
      rank: fallback.rank,
      status: fallback.status,
      permissions: fallback.permissions.map((permission) => ({
        key: permission,
      })),
    }
  }

  return null
}

function getRoleRank(role: RoleDoc | null): number | null {
  if (typeof role?.rank === 'number' && Number.isFinite(role.rank)) {
    return role.rank
  }

  if (typeof role?.authority_level === 'string') {
    switch (role.authority_level) {
      case 'owner':
      case 'admin':
      case 'manager':
      case 'viewer':
        return getAuthorityLevelRank(role.authority_level)
      default:
        return null
    }
  }

  return null
}

async function getGrantTenantKey(
  req: ScopedRequestLike,
  grant: AccessGrantDoc,
): Promise<string | null> {
  if (typeof grant.tenant_id === 'string' && grant.tenant_id.length > 0) {
    return grant.tenant_id
  }

  return resolveTenantKey(req, grant.tenant ?? grant.tenant_id)
}

function getPermissionMapKey(
  permissionKey: Permission,
  scopeType?: RoleScopeType,
): string {
  return `${permissionKey}:${scopeType ?? 'any'}`
}

function getRankCacheKey(maxRank: number, scopeType: RoleScopeType): string {
  return `${scopeType}:${maxRank}`
}

function getGrantPermissionKeys(grant: AccessGrantDoc): Permission[] {
  const roleDoc = normalizeRoleDoc(grant.role)
  const permissions = roleDoc?.permissions ?? []

  return permissions
    .map((permission) => {
      if (
        typeof permission === 'object' &&
        permission !== null &&
        'key' in permission
      ) {
        return typeof permission.key === 'string'
          ? (permission.key as Permission)
          : null
      }

      return null
    })
    .filter((permission): permission is Permission => Boolean(permission))
}

function isGrantActive(grant: AccessGrantDoc): boolean {
  const roleDoc = normalizeRoleDoc(grant.role)

  return grant.status === 'active' && (roleDoc?.status ?? 'active') === 'active'
}

async function buildAccessContext(
  req: ScopedRequestLike,
): Promise<AccessContext> {
  if (!req) {
    return {
      grants: [],
      permissionTenantIdsByScope: {},
      permissionTenantIdsAnyScope: {},
      permissionStoreIdsByScope: {},
      tenantIdsByMaxRank: {},
      storeIdsByMaxRank: {},
    }
  }

  if (req.__accessContextCache) {
    logAccessTrace(req, 'scoped-access.buildAccessContext:cache-hit')
    return req.__accessContextCache
  }

  if (req.__accessContextPromise) {
    logAccessTrace(req, 'scoped-access.buildAccessContext:promise-hit')
    return req.__accessContextPromise
  }

  const pendingContext = traceAccessStep({
    req,
    stage: 'scoped-access.buildAccessContext',
    run: async () => {
      const userId = getUserId(req)
      if (!userId || typeof req.payload?.find !== 'function') {
        const emptyContext: AccessContext = {
          grants: [],
          permissionTenantIdsByScope: {},
          permissionTenantIdsAnyScope: {},
          permissionStoreIdsByScope: {},
          tenantIdsByMaxRank: {},
          storeIdsByMaxRank: {},
        }
        req.__accessContextCache = emptyContext
        req.__accessGrantsCache = []
        return emptyContext
      }

      const find = req.payload.find as (args: {
        collection: string
        where: unknown
        limit: number
        depth: number
        overrideAccess: boolean
        pagination: boolean
      }) => Promise<{ docs?: AccessGrantDoc[] }>

      const result = await find({
        collection: 'access_grants',
        where: {
          and: [
            {
              user: {
                equals: userId,
              },
            },
            {
              status: {
                equals: 'active',
              },
            },
          ],
        },
        limit: 200,
        depth: 0,
        overrideAccess: true,
        pagination: false,
      })

      const grants = result.docs ?? []
      await hydrateGrantRoles(req, grants)

      const permissionTenantIdsByScope = new Map<string, Set<string>>()
      const permissionTenantIdsAnyScope = new Map<string, Set<string>>()
      const permissionStoreIdsByScope = new Map<string, Set<string | number>>()
      const tenantIdsByMaxRank = new Map<string, Set<string>>()
      const storeIdsByMaxRank = new Map<string, Set<string | number>>()

      for (const grant of grants) {
        if (!isGrantActive(grant)) {
          continue
        }

        const roleDoc = normalizeRoleDoc(grant.role)
        const scopeType = roleDoc?.scope_type
        const rank = getRoleRank(roleDoc)
        const tenantKey = await getGrantTenantKey(req, grant)
        const storeId = normalizeStoreId(grant.store)
        const permissionKeys = getGrantPermissionKeys(grant)

        if (scopeType && tenantKey) {
          for (const permissionKey of permissionKeys) {
            const scopedKey = getPermissionMapKey(permissionKey, scopeType)
            const anyScopeKey = getPermissionMapKey(permissionKey)

            permissionTenantIdsByScope.set(
              scopedKey,
              (permissionTenantIdsByScope.get(scopedKey) ?? new Set()).add(tenantKey),
            )
            permissionTenantIdsAnyScope.set(
              anyScopeKey,
              (permissionTenantIdsAnyScope.get(anyScopeKey) ?? new Set()).add(tenantKey),
            )
          }
        }

        if (scopeType === 'store' && storeId) {
          for (const permissionKey of permissionKeys) {
            const storePermissionKey = getPermissionMapKey(permissionKey, 'store')
            permissionStoreIdsByScope.set(
              storePermissionKey,
              (permissionStoreIdsByScope.get(storePermissionKey) ?? new Set()).add(storeId),
            )
          }
        }

        if (rank != null && tenantKey) {
          for (let currentRank = rank; currentRank <= 4; currentRank += 1) {
            const key = getRankCacheKey(currentRank, 'tenant')
            tenantIdsByMaxRank.set(
              key,
              (tenantIdsByMaxRank.get(key) ?? new Set()).add(tenantKey),
            )
          }
        }

        if (rank != null && storeId && scopeType === 'store') {
          for (let currentRank = rank; currentRank <= 4; currentRank += 1) {
            const key = getRankCacheKey(currentRank, 'store')
            storeIdsByMaxRank.set(
              key,
              (storeIdsByMaxRank.get(key) ?? new Set()).add(storeId),
            )
          }
        }
      }

      const context: AccessContext = {
        grants,
        permissionTenantIdsByScope: Object.fromEntries(
          [...permissionTenantIdsByScope.entries()].map(([key, ids]) => [
            key,
            [...ids],
          ]),
        ),
        permissionTenantIdsAnyScope: Object.fromEntries(
          [...permissionTenantIdsAnyScope.entries()].map(([key, ids]) => [
            key,
            [...ids],
          ]),
        ),
        permissionStoreIdsByScope: Object.fromEntries(
          [...permissionStoreIdsByScope.entries()].map(([key, ids]) => [
            key,
            [...ids],
          ]),
        ),
        tenantIdsByMaxRank: Object.fromEntries(
          [...tenantIdsByMaxRank.entries()].map(([key, ids]) => [key, [...ids]]),
        ),
        storeIdsByMaxRank: Object.fromEntries(
          [...storeIdsByMaxRank.entries()].map(([key, ids]) => [key, [...ids]]),
        ),
      }

      req.__accessContextCache = context
      req.__accessGrantsCache = grants
      logAccessTrace(req, 'scoped-access.buildAccessContext:summary', {
        grantCount: grants.length,
        tenantPermissionKeyCount: Object.keys(context.permissionTenantIdsByScope).length,
        storePermissionKeyCount: Object.keys(context.permissionStoreIdsByScope).length,
      })
      return context
    },
  })

  req.__accessContextPromise = pendingContext

  try {
    return await pendingContext
  } finally {
    req.__accessContextPromise = undefined
  }
}

export async function getUserAccessGrants(
  req: ScopedRequestLike,
): Promise<AccessGrantDoc[]> {
  return (await buildAccessContext(req)).grants
}

async function getGrantedTenantIdsForPermission(
  req: ScopedRequestLike,
  resource: PermissionResource,
  action: PermissionAction,
): Promise<string[]> {
  const context = await buildAccessContext(req)
  return (
    context.permissionTenantIdsByScope[
      getPermissionMapKey(toPermission(resource, action), 'tenant')
    ] ?? []
  )
}

export async function getGrantedTenantIdsForPermissionAnyScope(
  req: ScopedRequestLike,
  resource: PermissionResource,
  action: PermissionAction,
): Promise<string[]> {
  const context = await buildAccessContext(req)
  return (
    context.permissionTenantIdsAnyScope[
      getPermissionMapKey(toPermission(resource, action))
    ] ?? []
  )
}

async function getGrantedStoreIdsForPermission(
  req: ScopedRequestLike,
  resource: PermissionResource,
  action: PermissionAction,
): Promise<Array<string | number>> {
  const context = await buildAccessContext(req)
  return (
    context.permissionStoreIdsByScope[
      getPermissionMapKey(toPermission(resource, action), 'store')
    ] ?? []
  )
}

export async function hasScopedRole(
  req: ScopedRequestLike,
  roleKeys: readonly string[],
): Promise<boolean> {
  const grants = await getUserAccessGrants(req)
  return grants.some((grant) => {
    if (!isGrantActive(grant)) {
      return false
    }

    const roleDoc = normalizeRoleDoc(grant.role)
    return Boolean(roleDoc?.key && roleKeys.includes(roleDoc.key))
  })
}

function getTenantStoreCacheKey(tenantIds: string[]): string {
  return [...tenantIds].sort().join('|')
}

export async function getStoreIdsForTenantIds(
  req: ScopedRequestLike,
  tenantIds: string[],
): Promise<Array<string | number>> {
  if (!req || tenantIds.length === 0 || typeof req.payload?.find !== 'function') {
    return []
  }

  const cacheKey = getTenantStoreCacheKey(tenantIds)
  req.__tenantScopedStoreIdsCache ??= {}
  const cached = req.__tenantScopedStoreIdsCache[cacheKey]
  if (Array.isArray(cached)) {
    logAccessTrace(req, 'scoped-access.getStoreIdsForTenantIds:cache-hit', {
      tenantIds,
      storeCount: cached.length,
    })
    return cached
  }

  const find = req.payload.find as (args: {
    collection: string
    where: unknown
    limit: number
    depth: number
    overrideAccess: boolean
    pagination: boolean
  }) => Promise<{ docs?: Array<{ id?: string | number | null }> }>

  const result = await traceAccessStep({
    req,
    stage: 'scoped-access.getStoreIdsForTenantIds.findStores',
    details: {
      tenantIds,
    },
    run: () =>
      find({
        collection: 'stores',
        where: {
          tenant_id: {
            in: tenantIds,
          },
        },
        limit: 1000,
        depth: 0,
        overrideAccess: true,
        pagination: false,
      }),
  })

  const storeIds = (result.docs ?? [])
    .map((doc) => doc.id)
    .filter((id): id is string | number => typeof id === 'string' || typeof id === 'number')

  req.__tenantScopedStoreIdsCache[cacheKey] = storeIds
  return storeIds
}

export function buildTenantWhere(tenantIds: string[]): Where | false {
  if (tenantIds.length === 0) {
    return false
  }

  return {
    tenant_id: {
      in: tenantIds,
    },
  }
}

const storeScopeFieldBySlug: Record<string, 'id' | 'store'> = {
  stores: 'id',
  menus: 'store',
  'menu-groups': 'store',
  reviews: 'store',
  feature_stores: 'store',
  'popular-times': 'store',
  store_opening_hours: 'store',
  store_special_hours: 'store',
  store_price_range: 'store',
  ratings: 'store',
  payments: 'store',
  seats: 'store',
  images: 'store',
}

export function buildStoreWhere(
  slug: string,
  storeIds: Array<string | number>,
): Where | false {
  if (storeIds.length === 0) {
    return false
  }

  const field = storeScopeFieldBySlug[slug]
  if (!field) {
    return false
  }

  return {
    [field]: {
      in: storeIds,
    },
  }
}

export async function getGrantedTenantIds(
  req: ScopedRequestLike,
  slug: string,
  action: PermissionAction,
): Promise<string[]> {
  return getGrantedTenantIdsForPermission(
    req,
    slug as PermissionResource,
    action,
  )
}

export async function getGrantedStoreIds(
  req: ScopedRequestLike,
  slug: string,
  action: PermissionAction,
): Promise<Array<string | number>> {
  return getGrantedStoreIdsForPermission(
    req,
    slug as PermissionResource,
    action,
  )
}

export async function getScopedReadWhere(
  req: ScopedRequestLike,
  slug: string,
): Promise<Where | false> {
  const tenantIds = await getGrantedTenantIds(req, slug, 'read')
  const grantedStoreIds = await getGrantedStoreIds(req, slug, 'read')

  if (slug === 'stores') {
    const tenantWhere = buildTenantWhere(tenantIds)
    const storeWhere = buildStoreWhere(slug, grantedStoreIds)

    if (tenantWhere && storeWhere) {
      return {
        or: [tenantWhere, storeWhere],
      }
    }

    return tenantWhere || storeWhere
  }

  const tenantStoreIds = RELATION_SCOPED_COLLECTIONS.has(slug)
    ? await getStoreIdsForTenantIds(req, tenantIds)
    : []
  const relationStoreIds = [...new Set([...tenantStoreIds, ...grantedStoreIds])]
  return buildStoreWhere(slug, relationStoreIds)
}

export async function hasTenantPermissionFor(
  req: ScopedRequestLike,
  resource: PermissionResource,
  action: PermissionAction,
  tenantId?: string | null,
): Promise<boolean> {
  const tenantIds = await getGrantedTenantIdsForPermission(req, resource, action)

  if (!tenantId) {
    return tenantIds.length > 0
  }

  return tenantIds.includes(tenantId)
}

export async function hasStorePermissionFor(
  req: ScopedRequestLike,
  resource: PermissionResource,
  action: PermissionAction,
  storeId?: string | number | null,
): Promise<boolean> {
  const storeIds = await getGrantedStoreIdsForPermission(req, resource, action)

  if (!storeId) {
    return storeIds.length > 0
  }

  return storeIds.includes(storeId)
}

export async function getScopedWriteWhere(
  req: ScopedRequestLike,
  slug: string,
): Promise<Where | false> {
  const tenantIds = await getGrantedTenantIds(req, slug, 'update')
  const grantedStoreIds = await getGrantedStoreIds(req, slug, 'update')

  if (slug === 'stores') {
    const tenantWhere = buildTenantWhere(tenantIds)
    const storeWhere = buildStoreWhere(slug, grantedStoreIds)

    if (tenantWhere && storeWhere) {
      return {
        or: [tenantWhere, storeWhere],
      }
    }

    return tenantWhere || storeWhere
  }

  const tenantStoreIds = RELATION_SCOPED_COLLECTIONS.has(slug)
    ? await getStoreIdsForTenantIds(req, tenantIds)
    : []
  const relationStoreIds = [...new Set([...tenantStoreIds, ...grantedStoreIds])]
  return buildStoreWhere(slug, relationStoreIds)
}

export async function getScopedDeleteWhere(
  req: ScopedRequestLike,
  slug: string,
): Promise<Where | false> {
  const tenantIds = await getGrantedTenantIds(req, slug, 'delete')
  const grantedStoreIds = await getGrantedStoreIds(req, slug, 'delete')

  if (slug === 'stores') {
    const tenantWhere = buildTenantWhere(tenantIds)
    const storeWhere = buildStoreWhere(slug, grantedStoreIds)

    if (tenantWhere && storeWhere) {
      return {
        or: [tenantWhere, storeWhere],
      }
    }

    return tenantWhere || storeWhere
  }

  const tenantStoreIds = RELATION_SCOPED_COLLECTIONS.has(slug)
    ? await getStoreIdsForTenantIds(req, tenantIds)
    : []
  const relationStoreIds = [...new Set([...tenantStoreIds, ...grantedStoreIds])]
  return buildStoreWhere(slug, relationStoreIds)
}

export async function canCreateWithScopedAccess(args: {
  req: ScopedRequestLike
  slug: string
  data?: unknown
}): Promise<boolean> {
  const data =
    getData(args) ??
    (args.data && typeof args.data === 'object'
      ? (args.data as Record<string, unknown>)
      : null)

  const tenantIds = await getGrantedTenantIds(args.req, args.slug, 'create')
  const grantedStoreIds = await getGrantedStoreIds(args.req, args.slug, 'create')
  const tenantStoreIds = RELATION_SCOPED_COLLECTIONS.has(args.slug)
    ? await getStoreIdsForTenantIds(args.req, tenantIds)
    : []
  const storeIds = [...new Set([...grantedStoreIds, ...tenantStoreIds])]

  const tenantId = await resolveTenantKey(
    args.req,
    (data?.tenant as TenantValueLike | undefined) ??
      (typeof data?.tenant_id === 'string' ? data.tenant_id : null),
  )
  if (tenantId && tenantIds.includes(tenantId)) {
    return true
  }

  const field = storeScopeFieldBySlug[args.slug]
  if (field === 'store') {
    const storeId = normalizeDocId(data?.store)
    if (storeId && storeIds.includes(storeId)) {
      return true
    }
  }

  if (args.slug === 'stores' && tenantIds.length > 0) {
    return true
  }

  return false
}

export async function getGrantedTenantIdsByMaxRank(
  req: ScopedRequestLike,
  maxRank: number,
): Promise<string[]> {
  const context = await buildAccessContext(req)
  return context.tenantIdsByMaxRank[getRankCacheKey(maxRank, 'tenant')] ?? []
}

export async function getGrantedStoreIdsByMaxRank(
  req: ScopedRequestLike,
  maxRank: number,
): Promise<Array<string | number>> {
  const context = await buildAccessContext(req)
  return context.storeIdsByMaxRank[getRankCacheKey(maxRank, 'store')] ?? []
}

export async function getAccessGrantAdminWhere(
  req: ScopedRequestLike,
): Promise<Where | false> {
  const tenantIds = await getGrantedTenantIdsForPermission(
    req,
    'access_grants',
    'update',
  )
  const tenantDocIds = (
    await Promise.all(
      tenantIds.map((tenantId) => resolveTenantDocId(req, tenantId)),
    )
  ).filter(
    (tenantId): tenantId is string | number =>
      typeof tenantId === 'string' || typeof tenantId === 'number',
  )
  const tenantWhere =
    tenantDocIds.length > 0
      ? {
          tenant: {
            in: tenantDocIds,
          },
        }
      : false
  const storeIds = await getGrantedStoreIdsForPermission(
    req,
    'access_grants',
    'update',
  )
  const storeWhere =
    storeIds.length > 0
      ? {
          store: {
            in: storeIds,
          },
        }
      : false

  if (tenantWhere && storeWhere) {
    return {
      or: [tenantWhere, storeWhere],
    }
  }

  return tenantWhere || storeWhere
}

export async function getManagedUserIdsForAccessGrantScope(
  req: ScopedRequestLike,
): Promise<Array<string | number>> {
  if (!req || typeof req.payload?.find !== 'function') {
    return []
  }

  if (Array.isArray(req.__managedUserIdsForGrantScopeCache)) {
    logAccessTrace(req, 'scoped-access.getManagedUserIdsForAccessGrantScope:cache-hit', {
      userCount: req.__managedUserIdsForGrantScopeCache.length,
    })
    return req.__managedUserIdsForGrantScopeCache
  }

  const where = await getAccessGrantAdminWhere(req)
  if (!where) {
    return []
  }

  const find = req.payload.find as (args: {
    collection: string
    where: unknown
    limit: number
    depth: number
    overrideAccess: boolean
    pagination: boolean
  }) => Promise<{ docs?: AccessGrantDoc[] }>

  const result = await traceAccessStep({
    req,
    stage: 'scoped-access.getManagedUserIdsForAccessGrantScope.findAccessGrants',
    details: {
      where,
    },
    run: () =>
      find({
        collection: 'access_grants',
        where,
        limit: 1000,
        depth: 0,
        overrideAccess: true,
        pagination: false,
      }),
  })

  const managedUserIds = [
    ...new Set(
      (result.docs ?? [])
        .map((grant) => normalizeDocId(grant.user))
        .filter(
          (userId): userId is string | number =>
            typeof userId === 'string' || typeof userId === 'number',
        ),
    ),
  ]

  req.__managedUserIdsForGrantScopeCache = managedUserIds
  return managedUserIds
}

export async function canManageTenant(
  req: ScopedRequestLike,
  tenantId: string,
): Promise<boolean> {
  return hasTenantPermissionFor(req, 'access_grants', 'update', tenantId)
}

export async function canManageStore(
  req: ScopedRequestLike,
  storeId: string | number,
): Promise<boolean> {
  return hasStorePermissionFor(req, 'access_grants', 'update', storeId)
}

export async function canCreateAccessGrant(args: {
  req: ScopedRequestLike
  data?: unknown
}): Promise<boolean> {
  const data =
    getData(args) ??
    (args.data && typeof args.data === 'object'
      ? (args.data as Record<string, unknown>)
      : null)

  const hasScopedCreateInput =
    !!data &&
    ('tenant' in data ||
      'tenant_id' in data ||
      'store' in data ||
      'role' in data ||
      'user' in data)

  if (!hasScopedCreateInput) {
    const tenantIds = await getGrantedTenantIdsForPermission(
      args.req,
      'access_grants',
      'create',
    )
    if (tenantIds.length > 0) {
      return true
    }

    const storeIds = await getGrantedStoreIdsForPermission(
      args.req,
      'access_grants',
      'create',
    )
    return storeIds.length > 0
  }

  const tenantId = await resolveTenantKey(
    args.req,
    (data?.tenant as TenantValueLike | undefined) ??
      (typeof data?.tenant_id === 'string' ? data.tenant_id : null),
  )
  const storeId = normalizeDocId(data?.store)

  if (storeId) {
    return hasStorePermissionFor(args.req, 'access_grants', 'create', storeId)
  }

  if (!tenantId) {
    return false
  }

  return hasTenantPermissionFor(args.req, 'access_grants', 'create', tenantId)
}

export function getSelfAccessGrantWhere(req: ScopedRequestLike): Where | false {
  const userId = getUserId(req)
  if (!userId) {
    return false
  }

  return {
    user: {
      equals: userId,
    },
  }
}

export function createScopedReadAccess(slug: string): Access {
  return async ({ req }) => getScopedReadWhere(req, slug)
}

export function createScopedWriteAccess(slug: string): Access {
  return async ({ req }) => getScopedWriteWhere(req, slug)
}

export function createScopedDeleteAccess(slug: string): Access {
  return async ({ req }) => getScopedDeleteWhere(req, slug)
}
