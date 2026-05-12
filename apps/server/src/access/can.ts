import {
  isRestrictedAccount,
  isSuspendedLikeAccount,
  isSystemAdmin,
  isSystemOperator,
  isSystemOwner,
} from './roles'
import {
  getGrantedStoreIds,
  getGrantedTenantIds,
  STORE_DELETE_ROLES,
  STORE_READ_ROLES,
  STORE_SCOPED_COLLECTION_SLUGS,
  STORE_WRITE_ROLES,
  TENANT_DELETE_ROLES,
  TENANT_READ_ROLES,
  TENANT_SCOPED_COLLECTION_SLUGS,
  TENANT_WRITE_ROLES,
} from './scoped-access'
import { getRequestTenantId } from './tenant-access'
import type { PermissionAction, PermissionResource } from './permissions'

type RequestLike = {
  user?: unknown
  headers?: unknown
  query?: unknown
  payload?: {
    find?: unknown
  }
} | null

export type PermissionCheck = {
  resource: PermissionResource
  action: PermissionAction
  tenantId?: string | null
  storeId?: string | number | null
  subjectUserId?: string | number | null
  targetRelationTo?: 'stores' | 'users' | 'reviews' | 'menus' | 'profiles' | 'seats'
}

const systemAdminManagedResources = new Set<PermissionResource>([
  'tenants',
  'access_grants',
  'users',
  'profiles',
  'feature_stores',
  'feature_tags',
  'images',
  'ranking_segments',
  'store_rankings',
  'ranking_factors',
  'store_ranking_factors',
  'stores',
  'reviews',
  'menus',
  'menu-groups',
  'popular-times',
  'store_opening_hours',
  'store_special_hours',
  'store_price_range',
  'ratings',
  'payments',
  'seats',
])

const systemOperatorManagedResources = new Set<PermissionResource>([
  'feature_stores',
  'feature_tags',
  'images',
  'ranking_segments',
  'store_rankings',
  'ranking_factors',
  'store_ranking_factors',
  'stores',
  'reviews',
  'menus',
  'menu-groups',
  'popular-times',
  'store_opening_hours',
  'store_special_hours',
  'store_price_range',
  'ratings',
  'payments',
  'seats',
])

const tenantScopedResources = new Set<PermissionResource>(
  TENANT_SCOPED_COLLECTION_SLUGS,
)
const storeScopedResources = new Set<PermissionResource>(
  STORE_SCOPED_COLLECTION_SLUGS,
)
const publicTenantResources = new Set<PermissionResource>([
  'stores',
  'menus',
  'menu-groups',
  'reviews',
  'popular-times',
  'store_opening_hours',
  'store_special_hours',
  'ratings',
])
const sharedPublicResources = new Set<PermissionResource>([
  'genres',
  'categories',
])

function getUserId(req: RequestLike): string | number | null {
  if (!req || typeof req.user !== 'object' || req.user === null) {
    return null
  }

  const user = req.user as { id?: string | number | null }
  return user.id ?? null
}

function isWriteAction(action: PermissionAction): boolean {
  return action === 'create' || action === 'update' || action === 'delete'
}

function canByGlobalRole(
  req: RequestLike,
  resource: PermissionResource,
): boolean {
  if (isSystemOwner(req)) {
    return true
  }

  if (isSystemAdmin(req) && systemAdminManagedResources.has(resource)) {
    return true
  }

  return Boolean(
    isSystemOperator(req) && systemOperatorManagedResources.has(resource),
  )
}

async function hasTenantPermission(
  req: RequestLike,
  action: PermissionAction,
  tenantId?: string | null,
): Promise<boolean> {
  const roles =
    action === 'read' || action === 'admin_ui_access'
      ? TENANT_READ_ROLES
      : action === 'delete'
        ? TENANT_DELETE_ROLES
        : TENANT_WRITE_ROLES
  const tenantIds = await getGrantedTenantIds(req as never, roles)

  if (!tenantId) {
    return tenantIds.length > 0
  }

  return tenantIds.includes(tenantId)
}

async function hasStorePermission(
  req: RequestLike,
  action: PermissionAction,
  storeId?: string | number | null,
): Promise<boolean> {
  const roles =
    action === 'read' || action === 'admin_ui_access'
      ? STORE_READ_ROLES
      : action === 'delete'
        ? STORE_DELETE_ROLES
        : STORE_WRITE_ROLES
  const storeIds = await getGrantedStoreIds(req as never, roles)

  if (!storeId) {
    return storeIds.length > 0
  }

  return storeIds.includes(storeId)
}

function isSelfUserResource(
  req: RequestLike,
  resource: PermissionResource,
  action: PermissionAction,
  subjectUserId?: string | number | null,
): boolean {
  const currentUserId = getUserId(req)
  if (!currentUserId || !subjectUserId || currentUserId !== subjectUserId) {
    return false
  }

  if (resource === 'users' || resource === 'profiles') {
    return action === 'read' || action === 'update'
  }

  return false
}

async function canPublicRead(
  req: RequestLike,
  resource: PermissionResource,
  action: PermissionAction,
  explicitTenantId?: string | null,
): Promise<boolean> {
  if (action !== 'read') {
    return false
  }

  if (sharedPublicResources.has(resource)) {
    return true
  }

  if (!publicTenantResources.has(resource)) {
    return false
  }

  const tenantId = explicitTenantId ?? (await getRequestTenantId(req))
  return Boolean(tenantId)
}

async function canFeatureTagTarget(
  req: RequestLike,
  action: PermissionAction,
  check: PermissionCheck,
): Promise<boolean> {
  if (check.action === 'admin_ui_access') {
    return (
      (await hasTenantPermission(req, 'read', check.tenantId)) ||
      (await hasStorePermission(req, 'read', check.storeId))
    )
  }

  if (check.targetRelationTo === 'users') {
    if (check.action === 'delete') {
      return false
    }

    return Boolean(
      check.subjectUserId &&
        getUserId(req) &&
        check.subjectUserId === getUserId(req),
    )
  }

  if (check.targetRelationTo === 'stores') {
    return (
      (await hasStorePermission(req, action, check.storeId)) ||
      (await hasTenantPermission(req, action, check.tenantId))
    )
  }

  return false
}

async function canImageTarget(
  req: RequestLike,
  action: PermissionAction,
  check: PermissionCheck,
): Promise<boolean> {
  if (action === 'admin_ui_access') {
    return (
      (await hasStorePermission(req, 'read', check.storeId)) ||
      (await hasTenantPermission(req, 'read', check.tenantId))
    )
  }

  if (check.targetRelationTo === 'profiles') {
    return Boolean(
      check.subjectUserId &&
        getUserId(req) &&
        check.subjectUserId === getUserId(req),
    )
  }

  if (
    action === 'read' &&
    (check.targetRelationTo === 'stores' ||
      check.targetRelationTo === 'reviews' ||
      check.targetRelationTo === 'menus')
  ) {
    if (await canPublicRead(req, 'stores', 'read', check.tenantId)) {
      return true
    }
  }

  if (check.targetRelationTo === 'stores') {
    return (
      (await hasStorePermission(req, action, check.storeId)) ||
      (await hasTenantPermission(req, action, check.tenantId))
    )
  }

  if (
    check.targetRelationTo === 'reviews' ||
    check.targetRelationTo === 'menus' ||
    check.targetRelationTo === 'seats'
  ) {
    return hasTenantPermission(req, action, check.tenantId)
  }

  return false
}

export async function can(
  req: RequestLike,
  check: PermissionCheck,
): Promise<boolean> {
  if (isSuspendedLikeAccount(req)) {
    return false
  }

  if (isRestrictedAccount(req) && isWriteAction(check.action)) {
    return false
  }

  if (canByGlobalRole(req, check.resource)) {
    return true
  }

  if (
    isSelfUserResource(req, check.resource, check.action, check.subjectUserId)
  ) {
    return true
  }

  if (check.resource === 'feature_tags') {
    return canFeatureTagTarget(req, check.action, check)
  }

  if (check.resource === 'images') {
    return canImageTarget(req, check.action, check)
  }

  if (check.resource === 'access_grants') {
    if (
      check.action === 'read' &&
      check.subjectUserId &&
      check.subjectUserId === getUserId(req)
    ) {
      return true
    }

    return hasTenantPermission(req, check.action, check.tenantId)
  }

  if (await canPublicRead(req, check.resource, check.action, check.tenantId)) {
    return true
  }

  if (tenantScopedResources.has(check.resource)) {
    if (storeScopedResources.has(check.resource)) {
      return (
        (await hasStorePermission(req, check.action, check.storeId)) ||
        (await hasTenantPermission(req, check.action, check.tenantId))
      )
    }

    return hasTenantPermission(req, check.action, check.tenantId)
  }

  return false
}

export async function canAccessAdminUi(
  req: RequestLike,
  resource: PermissionResource,
  scope: Omit<PermissionCheck, 'resource' | 'action'> = {},
): Promise<boolean> {
  return can(req, {
    resource,
    action: 'admin_ui_access',
    ...scope,
  })
}
