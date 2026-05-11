import type { Access, Where } from 'payload'

export const SCOPED_ROLES = [
  'tenant_owner',
  'tenant_admin',
  'tenant_manager',
  'tenant_viewer',
  'store_owner',
  'store_admin',
  'store_manager',
  'store_viewer',
] as const

export const ACCESS_GRANT_STATUSES = ['active', 'invited', 'disabled'] as const

export type ScopedRole = (typeof SCOPED_ROLES)[number]
export type AccessGrantStatus = (typeof ACCESS_GRANT_STATUSES)[number]

type AccessGrantDoc = {
  id?: string | number
  tenant_id?: string | null
  role?: ScopedRole | null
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
} | null

export const TENANT_ADMIN_ROLES: ScopedRole[] = [
  'tenant_owner',
  'tenant_admin',
]
export const TENANT_DELETE_ROLES: ScopedRole[] = ['tenant_owner', 'tenant_admin']
export const TENANT_WRITE_ROLES: ScopedRole[] = [
  'tenant_owner',
  'tenant_admin',
  'tenant_manager',
]
export const TENANT_READ_ROLES: ScopedRole[] = [
  'tenant_owner',
  'tenant_admin',
  'tenant_manager',
  'tenant_viewer',
]
export const STORE_ADMIN_ROLES: ScopedRole[] = ['store_owner', 'store_admin']
export const STORE_WRITE_ROLES: ScopedRole[] = [
  'store_owner',
  'store_admin',
  'store_manager',
]
export const STORE_READ_ROLES: ScopedRole[] = [
  'store_owner',
  'store_admin',
  'store_manager',
  'store_viewer',
]
export const STORE_DELETE_ROLES: ScopedRole[] = ['store_owner', 'store_admin']

export const TENANT_SCOPED_COLLECTION_SLUGS = [
  'stores',
  'menus',
  'menu-groups',
  'reviews',
  'feature_stores',
  'feature_tags',
  'images',
  'popular-times',
  'store_opening_hours',
  'store_special_hours',
  'store_price_range',
  'ratings',
  'payments',
  'seats',
] as const

export const STORE_SCOPED_COLLECTION_SLUGS = [
  'stores',
  'menus',
  'menu-groups',
  'reviews',
  'feature_stores',
  'popular-times',
  'store_opening_hours',
  'store_special_hours',
  'store_price_range',
  'ratings',
  'payments',
  'seats',
] as const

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

function normalizeDocId(
  value: unknown,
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

function getData(args: unknown): Record<string, unknown> | null {
  if (!args || typeof args !== 'object' || !('data' in args)) {
    return null
  }

  const data = (args as { data?: unknown }).data
  return data && typeof data === 'object' ? (data as Record<string, unknown>) : null
}

export async function getUserAccessGrants(
  req: ScopedRequestLike,
): Promise<AccessGrantDoc[]> {
  if (!req) {
    return []
  }

  if (Array.isArray(req.__accessGrantsCache)) {
    return req.__accessGrantsCache
  }

  const userId = getUserId(req)
  if (!userId || typeof req.payload?.find !== 'function') {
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

  const docs = result.docs ?? []
  req.__accessGrantsCache = docs
  return docs
}

async function getMatchingGrants(
  req: ScopedRequestLike,
  roles: readonly ScopedRole[],
): Promise<AccessGrantDoc[]> {
  const grants = await getUserAccessGrants(req)
  return grants.filter(
    (grant) =>
      grant.status === 'active' &&
      typeof grant.role === 'string' &&
      roles.includes(grant.role),
  )
}

export async function hasScopedRole(
  req: ScopedRequestLike,
  roles: readonly ScopedRole[],
): Promise<boolean> {
  const grants = await getMatchingGrants(req, roles)
  return grants.length > 0
}

export async function getGrantedTenantIds(
  req: ScopedRequestLike,
  roles: readonly ScopedRole[],
): Promise<string[]> {
  const grants = await getMatchingGrants(req, roles)
  return [...new Set(grants.map((grant) => grant.tenant_id).filter((v): v is string => typeof v === 'string' && v.length > 0))]
}

export async function getGrantedStoreIds(
  req: ScopedRequestLike,
  roles: readonly ScopedRole[],
): Promise<Array<string | number>> {
  const grants = await getMatchingGrants(req, roles)
  return [
    ...new Set(
      grants
        .map((grant) => normalizeStoreId(grant.store))
        .filter((v): v is string | number => typeof v === 'string' || typeof v === 'number'),
    ),
  ]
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

export async function getScopedReadWhere(
  req: ScopedRequestLike,
  slug: string,
): Promise<Where | false> {
  const tenantWhere = buildTenantWhere(
    await getGrantedTenantIds(req, TENANT_READ_ROLES),
  )
  const storeWhere = buildStoreWhere(
    slug,
    await getGrantedStoreIds(req, STORE_READ_ROLES),
  )

  if (tenantWhere && storeWhere) {
    return {
      or: [tenantWhere, storeWhere],
    }
  }

  return tenantWhere || storeWhere
}

export async function getScopedWriteWhere(
  req: ScopedRequestLike,
  slug: string,
): Promise<Where | false> {
  const tenantWhere = buildTenantWhere(
    await getGrantedTenantIds(req, TENANT_WRITE_ROLES),
  )
  const storeWhere = buildStoreWhere(
    slug,
    await getGrantedStoreIds(req, STORE_WRITE_ROLES),
  )

  if (tenantWhere && storeWhere) {
    return {
      or: [tenantWhere, storeWhere],
    }
  }

  return tenantWhere || storeWhere
}

export async function getScopedDeleteWhere(
  req: ScopedRequestLike,
  slug: string,
): Promise<Where | false> {
  const tenantWhere = buildTenantWhere(
    await getGrantedTenantIds(req, TENANT_DELETE_ROLES),
  )
  const storeWhere = buildStoreWhere(
    slug,
    await getGrantedStoreIds(req, STORE_DELETE_ROLES),
  )

  if (tenantWhere && storeWhere) {
    return {
      or: [tenantWhere, storeWhere],
    }
  }

  return tenantWhere || storeWhere
}

export async function canCreateWithScopedAccess(args: {
  req: ScopedRequestLike
  slug: string
  data?: unknown
}): Promise<boolean> {
  const data = getData(args) ?? (args.data && typeof args.data === 'object'
    ? (args.data as Record<string, unknown>)
    : null)

  const tenantIds = await getGrantedTenantIds(args.req, TENANT_WRITE_ROLES)
  const storeIds = await getGrantedStoreIds(args.req, STORE_WRITE_ROLES)

  const tenantId = typeof data?.tenant_id === 'string' ? data.tenant_id : null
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

export async function getAccessGrantAdminWhere(
  req: ScopedRequestLike,
): Promise<Where | false> {
  return buildTenantWhere(await getGrantedTenantIds(req, TENANT_ADMIN_ROLES))
}

export async function canManageTenant(
  req: ScopedRequestLike,
  tenantId: string,
): Promise<boolean> {
  const tenantIds = await getGrantedTenantIds(req, TENANT_ADMIN_ROLES)
  return tenantIds.includes(tenantId)
}

export async function canManageStore(
  req: ScopedRequestLike,
  storeId: string | number,
): Promise<boolean> {
  const storeIds = await getGrantedStoreIds(req, STORE_ADMIN_ROLES)
  return storeIds.includes(storeId)
}

export async function canCreateAccessGrant(args: {
  req: ScopedRequestLike
  data?: unknown
}): Promise<boolean> {
  const data = getData(args) ?? (args.data && typeof args.data === 'object'
    ? (args.data as Record<string, unknown>)
    : null)
  const tenantId = typeof data?.tenant_id === 'string' ? data.tenant_id : null

  if (!tenantId) {
    return false
  }

  const tenantIds = await getGrantedTenantIds(args.req, TENANT_ADMIN_ROLES)
  return tenantIds.includes(tenantId)
}

export function getSelfAccessGrantWhere(
  req: ScopedRequestLike,
): Where | false {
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
