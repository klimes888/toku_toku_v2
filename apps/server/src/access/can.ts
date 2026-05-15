import {
  isRestrictedAccount,
  isSuspendedLikeAccount,
  isSystemAdmin,
  isSystemOperator,
  isSystemOwner,
} from './roles'
import {
  getGrantedStoreIdsByMaxRank,
  getGrantedTenantIdsForPermissionAnyScope,
  getGrantedTenantIdsByMaxRank,
  hasStorePermissionFor,
  hasTenantPermissionFor,
  STORE_SCOPED_COLLECTION_SLUGS,
  TENANT_SCOPED_COLLECTION_SLUGS,
} from './scoped-access'
import { traceAccessStep } from './access-trace'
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
  'roles',
  'tenants',
  'access_grants',
  'users',
  'profiles',
  'staff-profiles',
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
const readMaxRank = 4
const writeMaxRank = 3
const deleteMaxRank = 2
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
  resource: PermissionResource,
  action: PermissionAction,
  tenantId?: string | null,
): Promise<boolean> {
  return hasTenantPermissionFor(req as never, resource, action, tenantId)
}

async function hasStorePermission(
  req: RequestLike,
  resource: PermissionResource,
  action: PermissionAction,
  storeId?: string | number | null,
): Promise<boolean> {
  return hasStorePermissionFor(req as never, resource, action, storeId)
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
      (await hasTenantPermission(req, 'feature_tags', 'read', check.tenantId)) ||
      (await hasStorePermission(req, 'feature_tags', 'read', check.storeId))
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
      (await hasStorePermission(req, 'feature_tags', action, check.storeId)) ||
      (await hasTenantPermission(req, 'feature_tags', action, check.tenantId))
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
      (await hasStorePermission(req, 'images', 'read', check.storeId)) ||
      (await hasTenantPermission(req, 'images', 'read', check.tenantId))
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
      (await hasStorePermission(req, 'images', action, check.storeId)) ||
      (await hasTenantPermission(req, 'images', action, check.tenantId))
    )
  }

  if (
    check.targetRelationTo === 'reviews' ||
    check.targetRelationTo === 'menus' ||
    check.targetRelationTo === 'seats'
  ) {
    return hasTenantPermission(req, 'images', action, check.tenantId)
  }

  return false
}

async function canFeatureStoresScoped(
  req: RequestLike,
  action: PermissionAction,
  check: PermissionCheck,
): Promise<boolean> {
  const maxRank =
    action === 'read' || action === 'admin_ui_access'
      ? readMaxRank
      : action === 'delete'
        ? deleteMaxRank
        : writeMaxRank

  const tenantIds = await getGrantedTenantIdsByMaxRank(req as never, maxRank)
  const storeIds = await getGrantedStoreIdsByMaxRank(req as never, maxRank)

  if (check.storeId && storeIds.includes(check.storeId)) {
    return true
  }

  if (check.tenantId && tenantIds.includes(check.tenantId)) {
    return true
  }

  return !check.storeId && !check.tenantId
    ? tenantIds.length > 0 || storeIds.length > 0
    : false
}

export async function can(
  req: RequestLike,
  check: PermissionCheck,
): Promise<boolean> {
  return traceAccessStep({
    req,
    stage: 'can.evaluate',
    details: {
      resource: check.resource,
      action: check.action,
      tenantId: check.tenantId ?? null,
      storeId: check.storeId ?? null,
      subjectUserId: check.subjectUserId ?? null,
      targetRelationTo: check.targetRelationTo ?? null,
    },
    run: async () => {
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

      if (check.resource === 'feature_stores') {
        return canFeatureStoresScoped(req, check.action, check)
      }

      if (check.resource === 'access_grants') {
        if (
          check.action === 'read' &&
          check.subjectUserId &&
          check.subjectUserId === getUserId(req)
        ) {
          return true
        }

        if (check.storeId) {
          return hasStorePermission(
            req,
            'access_grants',
            check.action,
            check.storeId,
          )
        }

        if (check.tenantId) {
          return hasTenantPermission(
            req,
            'access_grants',
            check.action,
            check.tenantId,
          )
        }

        if (check.action === 'read' || check.action === 'admin_ui_access') {
          return (
            (await hasTenantPermission(req, 'access_grants', check.action)) ||
            (await hasStorePermission(req, 'access_grants', check.action))
          )
        }

        return false
      }

      if (check.resource === 'roles') {
        if (check.action === 'delete') {
          return false
        }

        if (check.action === 'read' || check.action === 'admin_ui_access') {
          const tenantIds = await getGrantedTenantIdsForPermissionAnyScope(
            req as never,
            'roles',
            check.action,
          )

          return tenantIds.length > 0
        }

        if ((check.action === 'create' || check.action === 'update') && check.tenantId) {
          return hasTenantPermission(req, 'roles', check.action, check.tenantId)
        }

        return false
      }

      if (await canPublicRead(req, check.resource, check.action, check.tenantId)) {
        return true
      }

      if (tenantScopedResources.has(check.resource)) {
        if (storeScopedResources.has(check.resource)) {
          return (
            (await hasStorePermission(req, check.resource, check.action, check.storeId)) ||
            (await hasTenantPermission(req, check.resource, check.action, check.tenantId))
          )
        }

        return hasTenantPermission(req, check.resource, check.action, check.tenantId)
      }

      return false
    },
  })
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
