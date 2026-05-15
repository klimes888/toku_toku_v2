import type { Access, CollectionConfig, Where } from 'payload'
import { logAccessTrace, traceAccessStep } from './access-trace'
import { tenantReadAccess } from './tenant-access'
import { getRequestTenantId, resolveTenantDocId, resolveTenantKey } from './tenant-access'
import {
  isRestrictedAccount,
  isSuspendedLikeAccount,
  isSystemAdmin,
  isSystemOperator,
  isSystemOwner,
} from './roles'
import {
  buildStoreWhere,
  canCreateAccessGrant,
  canCreateWithScopedAccess,
  getGrantedStoreIds,
  getGrantedTenantIds,
  getGrantedTenantIdsForPermissionAnyScope,
  getGrantedStoreIdsByMaxRank,
  getGrantedTenantIdsByMaxRank,
  getStoreIdsForTenantIds,
  getManagedUserIdsForAccessGrantScope,
  createScopedDeleteAccess,
  createScopedReadAccess,
  createScopedWriteAccess,
  getAccessGrantAdminWhere,
  getSelfAccessGrantWhere,
  TENANT_SCOPED_COLLECTION_SLUGS,
} from './scoped-access'
import {
  createFeatureTagCreateAccess,
  createFeatureTagDeleteAccess,
  createFeatureTagReadAccess,
  createFeatureTagWriteAccess,
  createImageCreateAccess,
  createImageDeleteAccess,
  createImageReadAccess,
  createImageWriteAccess,
} from './target-access'

import {
  getCollectionPolicy,
  type CollectionPolicy,
  type CollectionPublicReadIntent,
  type FieldRestrictionNeed,
  type PermissionPolicyNeed,
} from '@/collections/collection-policy-registry'

export type PublicReadHelperStatus = {
  intent: CollectionPublicReadIntent
  isCandidate: boolean
  isExpected: boolean
  isPolicyEnabled: boolean
}

export type PermissionPolicyHelperStatus = {
  need: PermissionPolicyNeed
  requiresPolicy: boolean
  isPolicyEnabled: boolean
}

export type FieldRestrictionHelperStatus = {
  need: FieldRestrictionNeed
  isCandidate: boolean
  isRequired: boolean
  isPolicyEnabled: boolean
}

function composePolicyAccess(base?: Access, extra?: Access): Access {
  return async (args) => {
    const baseResult = base ? await base(args) : true
    const extraResult = extra ? await extra(args) : true

    if (baseResult === false || extraResult === false) {
      return false
    }

    if (typeof baseResult === 'object' && typeof extraResult === 'object') {
      return {
        and: [baseResult, extraResult],
      }
    }

    if (typeof baseResult === 'object') {
      return baseResult
    }

    if (typeof extraResult === 'object') {
      return extraResult
    }

    return baseResult && extraResult
  }
}

function traceNamedAccess(slug: string, action: string, access: Access): Access {
  return async (args) => {
    const result = await traceAccessStep({
      req: args.req,
      stage: `policy-helpers.${slug}.${action}`,
      run: () => access(args),
    })

    logAccessTrace(args.req, `policy-helpers.${slug}.${action}:result`, {
      result:
        result === false
          ? false
          : result === true
            ? true
            : {
                type: 'where',
                keys:
                  result && typeof result === 'object'
                    ? Object.keys(result)
                    : [],
              },
    })

    return result
  }
}

function composePolicyAccessAny(...candidates: Array<Access | undefined>): Access {
  return async (args) => {
    const resolved = (
      await Promise.all(
        candidates
          .filter((candidate): candidate is Access => Boolean(candidate))
          .map((candidate) => candidate(args)),
      )
    ).filter((result): result is true | Where => result !== false)

    if (resolved.length === 0) {
      return false
    }

    if (resolved.some((result) => result === true)) {
      return true
    }

    const wheres = resolved.filter((result): result is Where => result !== true)

    if (wheres.length === 1) {
      return wheres[0]!
    }

    return {
      or: wheres,
    }
  }
}

function composeAdminAwareAccess(options: {
  admin?: Access
  operator?: Access
  base?: Access
  denyRestrictedWrite?: boolean
}): Access {
  return async (args) => {
    if (isSuspendedLikeAccount(args.req)) {
      return false
    }

    if (options.denyRestrictedWrite && isRestrictedAccount(args.req)) {
      return false
    }

    if (options.admin && (await options.admin(args))) {
      return true
    }

    if (options.operator && (await options.operator(args))) {
      return true
    }

    return options.base ? options.base(args) : true
  }
}

const userSelfAccess: Access = async ({ req }) => {
  const userId = req.user?.id
  if (!userId) {
    return false
  }

  return {
    id: {
      equals: userId,
    },
  }
}

const managedUsersReadAccess: Access = async ({ req }) => {
  const userIds = await getManagedUserIdsForAccessGrantScope(req)
  if (userIds.length === 0) {
    return false
  }

  return {
    id: {
      in: userIds,
    },
  }
}

const grantManagedAllUsersReadAccess: Access = async ({ req }) => {
  const writableTenantIds = await getGrantedTenantIdsForPermissionAnyScope(
    req,
    'access_grants',
    'update',
  )
  const creatableTenantIds = await getGrantedTenantIdsForPermissionAnyScope(
    req,
    'access_grants',
    'create',
  )
  const manageableStoreIds = await getGrantedStoreIdsByMaxRank(req, 2)

  if (
    writableTenantIds.length === 0 &&
    creatableTenantIds.length === 0 &&
    manageableStoreIds.length === 0
  ) {
    return false
  }

  return true
}

const grantManagedStoresReadAccess: Access = async ({ req }) => {
  const writableTenantIds = await getGrantedTenantIdsForPermissionAnyScope(
    req,
    'access_grants',
    'update',
  )
  const creatableTenantIds = await getGrantedTenantIdsForPermissionAnyScope(
    req,
    'access_grants',
    'create',
  )
  const writableStoreIds = await getGrantedStoreIds(req, 'access_grants', 'update')
  const creatableStoreIds = await getGrantedStoreIds(req, 'access_grants', 'create')

  const tenantWhere = {
    tenant_id: {
      in: [...new Set([...writableTenantIds, ...creatableTenantIds])],
    },
  }
  const storeWhere = buildStoreWhere('stores', [
    ...new Set([...writableStoreIds, ...creatableStoreIds]),
  ])

  const hasTenantWhere = tenantWhere.tenant_id.in.length > 0
  if (hasTenantWhere && storeWhere) {
    return {
      or: [tenantWhere, storeWhere],
    }
  }

  if (hasTenantWhere) {
    return tenantWhere
  }

  return storeWhere
}

const profileSelfAccess: Access = async ({ req }) => {
  const userId = req.user?.id
  if (!userId) {
    return false
  }

  return {
    user: {
      equals: userId,
    },
  }
}

function buildPrimaryStoreWhere(
  storeIds: Array<string | number>,
): Where | false {
  if (storeIds.length === 0) {
    return false
  }

  return {
    primary_store: {
      in: storeIds,
    },
  }
}

function createStaffProfilesScopedReadAccess(): Access {
  return async ({ req }) => {
    const tenantKeys = await getGrantedTenantIds(req, 'staff-profiles', 'read')
    const tenantDocIds = (
      await Promise.all(tenantKeys.map((tenantKey) => resolveTenantDocId(req, tenantKey)))
    ).filter(
      (tenantDocId): tenantDocId is string | number =>
        typeof tenantDocId === 'string' || typeof tenantDocId === 'number',
    )
    const storeIds = await getGrantedStoreIds(req, 'staff-profiles', 'read')

    const tenantWhere =
      tenantDocIds.length > 0
        ? ({
            tenant: {
              in: tenantDocIds,
            },
          } as Where)
        : false
    const storeWhere = buildPrimaryStoreWhere(storeIds)

    if (tenantWhere && storeWhere) {
      return {
        or: [tenantWhere, storeWhere],
      }
    }

    return tenantWhere || storeWhere
  }
}

function createStaffProfilesScopedWriteAccess(
  action: 'update' | 'delete',
): Access {
  return async ({ req }) => {
    const tenantKeys = await getGrantedTenantIds(req, 'staff-profiles', action)
    const tenantDocIds = (
      await Promise.all(tenantKeys.map((tenantKey) => resolveTenantDocId(req, tenantKey)))
    ).filter(
      (tenantDocId): tenantDocId is string | number =>
        typeof tenantDocId === 'string' || typeof tenantDocId === 'number',
    )
    const storeIds = await getGrantedStoreIds(req, 'staff-profiles', action)

    const tenantWhere =
      tenantDocIds.length > 0
        ? ({
            tenant: {
              in: tenantDocIds,
            },
          } as Where)
        : false
    const storeWhere = buildPrimaryStoreWhere(storeIds)

    if (tenantWhere && storeWhere) {
      return {
        or: [tenantWhere, storeWhere],
      }
    }

    return tenantWhere || storeWhere
  }
}

const staffProfilesCreateAccess: Access = async ({ req, data }) => {
  const tenantKeys = await getGrantedTenantIds(req, 'staff-profiles', 'create')
  const storeIds = await getGrantedStoreIds(req, 'staff-profiles', 'create')
  const dataRecord =
    data && typeof data === 'object' ? (data as Record<string, unknown>) : null

  if (
    !dataRecord ||
    (!('tenant' in dataRecord) && !('tenant_id' in dataRecord) && !('primary_store' in dataRecord))
  ) {
    return tenantKeys.length > 0 || storeIds.length > 0
  }

  const tenantKey = await resolveTenantKey(
    req,
    (dataRecord.tenant as Parameters<typeof resolveTenantKey>[1]) ??
      (typeof dataRecord.tenant_id === 'string' ? dataRecord.tenant_id : null),
  )
  if (tenantKey && tenantKeys.includes(tenantKey)) {
    return true
  }

  const primaryStoreId =
    typeof dataRecord.primary_store === 'string' ||
    typeof dataRecord.primary_store === 'number'
      ? dataRecord.primary_store
      : typeof dataRecord.primary_store === 'object' &&
          dataRecord.primary_store !== null &&
          'id' in dataRecord.primary_store &&
          (typeof dataRecord.primary_store.id === 'string' ||
            typeof dataRecord.primary_store.id === 'number')
        ? dataRecord.primary_store.id
        : null

  return Boolean(primaryStoreId && storeIds.includes(primaryStoreId))
}

function createManagedTenantsReadAccess(): Access {
  return async ({ req }) => {
    const tenantKeys = await getGrantedTenantIdsByMaxRank(req, 4)
    if (tenantKeys.length === 0) {
      return false
    }

    const tenantDocIds = (
      await Promise.all(tenantKeys.map((tenantKey) => resolveTenantDocId(req, tenantKey)))
    ).filter(
      (tenantDocId): tenantDocId is string | number =>
        typeof tenantDocId === 'string' || typeof tenantDocId === 'number',
    )

    if (tenantDocIds.length === 0) {
      return false
    }

    return {
      id: {
        in: tenantDocIds,
      },
    }
  }
}

function isPublicReadPolicyEnabled(slug: string): boolean {
  const policy = getCollectionPolicy(slug)
  return policy.publicReadIntent === 'expected'
}

function createPublicTenantReadAccess(slug: string): Access {
  if (slug === 'stores') {
    return tenantReadAccess
  }

  return async ({ req }) => {
    const tenantId = await getRequestTenantId(req)
    if (!tenantId) {
      return false
    }

    const storeIds = await getStoreIdsForTenantIds(req, [tenantId])
    return buildStoreWhere(slug, storeIds)
  }
}

function canCreateUserAccount(req: { user?: unknown } | null | undefined): boolean {
  return isSystemAdmin(req)
}

const systemAdminManagedSlugs = new Set([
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
  'staff-profiles',
])

const systemOperatorManagedSlugs = new Set([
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

const scopedManagedSlugs = new Set<string>(TENANT_SCOPED_COLLECTION_SLUGS)

function getSystemAdminBypass(slug: string): Access | undefined {
  if (!systemAdminManagedSlugs.has(slug)) {
    return undefined
  }

  return async ({ req }) => isSystemAdmin(req) || isSystemOwner(req)
}

function getSystemOperatorBypass(slug: string): Access | undefined {
  if (!systemOperatorManagedSlugs.has(slug)) {
    return undefined
  }

  return async ({ req }) => isSystemOperator(req)
}

function isScopedManagedSlug(slug: string): boolean {
  return scopedManagedSlugs.has(slug)
}

function createScopedCreateAccess(slug: string): Access {
  return async ({ req, data }) => canCreateWithScopedAccess({ req, slug, data })
}

function createAccessGrantsReadAccess(): Access {
  return async ({ req }) => {
    const selfWhere = getSelfAccessGrantWhere(req)
    const adminWhere = await getAccessGrantAdminWhere(req)

    if (selfWhere && adminWhere) {
      return {
        or: [selfWhere, adminWhere],
      }
    }

    return selfWhere || adminWhere
  }
}

const accessGrantCreateAccess: Access = async ({ req, data }) =>
  canCreateAccessGrant({ req, data })

const featureStoreReadMaxRank = 4
const featureStoreWriteMaxRank = 3
const featureStoreDeleteMaxRank = 2

function createFeatureStoresScopedReadAccess(): Access {
  return async ({ req }) => {
    const tenantStoreIds = await getStoreIdsForTenantIds(
      req,
      await getGrantedTenantIdsByMaxRank(req, featureStoreReadMaxRank),
    )
    const grantedStoreIds = await getGrantedStoreIdsByMaxRank(
      req,
      featureStoreReadMaxRank,
    )

    return buildStoreWhere('feature_stores', [
      ...new Set([...tenantStoreIds, ...grantedStoreIds]),
    ])
  }
}

function createFeatureStoresScopedWriteAccess(): Access {
  return async ({ req }) => {
    const tenantStoreIds = await getStoreIdsForTenantIds(
      req,
      await getGrantedTenantIdsByMaxRank(req, featureStoreWriteMaxRank),
    )
    const grantedStoreIds = await getGrantedStoreIdsByMaxRank(
      req,
      featureStoreWriteMaxRank,
    )

    return buildStoreWhere('feature_stores', [
      ...new Set([...tenantStoreIds, ...grantedStoreIds]),
    ])
  }
}

function createFeatureStoresScopedDeleteAccess(): Access {
  return async ({ req }) => {
    const tenantStoreIds = await getStoreIdsForTenantIds(
      req,
      await getGrantedTenantIdsByMaxRank(req, featureStoreDeleteMaxRank),
    )
    const grantedStoreIds = await getGrantedStoreIdsByMaxRank(
      req,
      featureStoreDeleteMaxRank,
    )

    return buildStoreWhere('feature_stores', [
      ...new Set([...tenantStoreIds, ...grantedStoreIds]),
    ])
  }
}

const featureStoresCreateAccess: Access = async ({ req, data }) => {
  const tenantIds = await getGrantedTenantIdsByMaxRank(req, featureStoreWriteMaxRank)
  const storeIds = await getGrantedStoreIdsByMaxRank(req, featureStoreWriteMaxRank)
  const tenantStoreIds = await getStoreIdsForTenantIds(req, tenantIds)
  const storeId =
    data && typeof data === 'object' && 'store' in data
      ? typeof data.store === 'string' || typeof data.store === 'number'
        ? data.store
        : typeof data.store === 'object' &&
            data.store !== null &&
            'id' in data.store &&
            (typeof data.store.id === 'string' || typeof data.store.id === 'number')
          ? data.store.id
          : null
      : null

  if (
    storeId &&
    [...new Set([...storeIds, ...tenantStoreIds])].includes(storeId)
  ) {
    return true
  }

  return false
}

export function getPublicReadHelperStatus(slug: string): PublicReadHelperStatus {
  const policy = getCollectionPolicy(slug)

  return {
    intent: policy.publicReadIntent,
    isCandidate: policy.publicReadIntent !== 'none',
    isExpected: policy.publicReadIntent === 'expected',
    isPolicyEnabled: isPublicReadPolicyEnabled(slug),
  }
}

export function isPublicReadExpected(slug: string): boolean {
  return getPublicReadHelperStatus(slug).isExpected
}

export function getPermissionPolicyHelperStatus(
  slug: string,
): PermissionPolicyHelperStatus {
  const policy = getCollectionPolicy(slug)

  return {
    need: policy.permissionPolicy,
    requiresPolicy: policy.permissionPolicy !== 'low',
    isPolicyEnabled: false,
  }
}

export function getFieldRestrictionHelperStatus(
  slug: string,
): FieldRestrictionHelperStatus {
  const policy = getCollectionPolicy(slug)

  return {
    need: policy.fieldRestriction,
    isCandidate: policy.fieldRestriction !== 'none',
    isRequired: policy.fieldRestriction === 'required',
    isPolicyEnabled: false,
  }
}

export function isFieldRestrictionCandidate(slug: string): boolean {
  return getFieldRestrictionHelperStatus(slug).isCandidate
}

export function withPermissionAccessSkeleton<T extends CollectionConfig>(
  config: T,
): T {
  return config
}

export function withCollectionPolicyAccess<T extends CollectionConfig>(
  config: T,
): T {
  const access = config.access ?? {}
  const slug = config.slug
  let nextConfig: T = config
  const adminBypass = getSystemAdminBypass(slug)
  const operatorBypass = getSystemOperatorBypass(slug)

  if (slug === 'access_grants') {
    nextConfig = {
      ...nextConfig,
      access: {
        ...access,
        read: composeAdminAwareAccess({
          admin: adminBypass,
          base: createAccessGrantsReadAccess(),
        }),
        create: composeAdminAwareAccess({
          admin: adminBypass,
          base: accessGrantCreateAccess,
          denyRestrictedWrite: true,
        }),
        update: composeAdminAwareAccess({
          admin: adminBypass,
          base: async ({ req }) => getAccessGrantAdminWhere(req),
          denyRestrictedWrite: true,
        }),
        delete: composeAdminAwareAccess({
          admin: adminBypass,
          base: async ({ req }) => getAccessGrantAdminWhere(req),
          denyRestrictedWrite: true,
        }),
      },
    }
  }

  if (slug === 'roles') {
    const nextAccess = nextConfig.access ?? {}
    nextConfig = {
      ...nextConfig,
      access: {
        ...nextAccess,
        read: composeAdminAwareAccess({
          admin: adminBypass,
          base: nextAccess.read,
        }),
        create: composeAdminAwareAccess({
          admin: adminBypass,
          base: nextAccess.create,
          denyRestrictedWrite: true,
        }),
        update: composeAdminAwareAccess({
          admin: adminBypass,
          base: nextAccess.update,
          denyRestrictedWrite: true,
        }),
        delete: composeAdminAwareAccess({
          admin: adminBypass,
          base: nextAccess.delete,
          denyRestrictedWrite: true,
        }),
      },
    }
  }

  if (slug === 'tenants') {
    const nextAccess = nextConfig.access ?? {}
    nextConfig = {
      ...nextConfig,
      access: {
        ...nextAccess,
        read: composeAdminAwareAccess({
          admin: adminBypass,
          base: createManagedTenantsReadAccess(),
        }),
        create: composeAdminAwareAccess({
          admin: adminBypass,
          base: nextAccess.create,
          denyRestrictedWrite: true,
        }),
        update: composeAdminAwareAccess({
          admin: adminBypass,
          base: nextAccess.update,
          denyRestrictedWrite: true,
        }),
        delete: composeAdminAwareAccess({
          admin: adminBypass,
          base: nextAccess.delete,
          denyRestrictedWrite: true,
        }),
      },
    }
  }

  if (slug === 'users') {
    const nextAccess = nextConfig.access ?? {}
    nextConfig = {
      ...nextConfig,
      access: {
        ...nextAccess,
        read: composeAdminAwareAccess({
          admin: adminBypass,
          base: composePolicyAccessAny(
            composePolicyAccess(userSelfAccess, nextAccess.read),
            managedUsersReadAccess,
            grantManagedAllUsersReadAccess,
          ),
        }),
        update: composeAdminAwareAccess({
          admin: adminBypass,
          base: composePolicyAccess(userSelfAccess, nextAccess.update),
          denyRestrictedWrite: true,
        }),
        create: async ({ req }) => canCreateUserAccount(req),
        delete: composeAdminAwareAccess({
          admin: adminBypass,
          base: async () => false,
          denyRestrictedWrite: true,
        }),
      },
    }
  }

  if (slug === 'profiles') {
    const nextAccess = nextConfig.access ?? {}
    nextConfig = {
      ...nextConfig,
      access: {
        ...nextAccess,
        read: composeAdminAwareAccess({
          admin: adminBypass,
          base: composePolicyAccess(profileSelfAccess, nextAccess.read),
        }),
        update: composeAdminAwareAccess({
          admin: adminBypass,
          base: composePolicyAccess(profileSelfAccess, nextAccess.update),
          denyRestrictedWrite: true,
        }),
        create: composeAdminAwareAccess({
          admin: adminBypass,
          base: async () => false,
          denyRestrictedWrite: true,
        }),
        delete: composeAdminAwareAccess({
          admin: adminBypass,
          base: async () => false,
          denyRestrictedWrite: true,
        }),
      },
    }
  }

  if (slug === 'staff-profiles') {
    const nextAccess = nextConfig.access ?? {}
    nextConfig = {
      ...nextConfig,
      access: {
        ...nextAccess,
        read: composeAdminAwareAccess({
          admin: adminBypass,
          base: createStaffProfilesScopedReadAccess(),
        }),
        create: composeAdminAwareAccess({
          admin: adminBypass,
          base: staffProfilesCreateAccess,
          denyRestrictedWrite: true,
        }),
        update: composeAdminAwareAccess({
          admin: adminBypass,
          base: createStaffProfilesScopedWriteAccess('update'),
          denyRestrictedWrite: true,
        }),
        delete: composeAdminAwareAccess({
          admin: adminBypass,
          base: createStaffProfilesScopedWriteAccess('delete'),
          denyRestrictedWrite: true,
        }),
      },
    }
  }

  if (slug === 'feature_tags') {
    const nextAccess = nextConfig.access ?? {}
    nextConfig = {
      ...nextConfig,
      access: {
        ...nextAccess,
        read: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: createFeatureTagReadAccess(),
        }),
        create: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: createFeatureTagCreateAccess,
          denyRestrictedWrite: true,
        }),
        update: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: createFeatureTagWriteAccess(),
          denyRestrictedWrite: true,
        }),
        delete: composeAdminAwareAccess({
          admin: adminBypass,
          base: createFeatureTagDeleteAccess(),
          denyRestrictedWrite: true,
        }),
      },
    }
  }

  if (slug === 'feature_stores') {
    const nextAccess = nextConfig.access ?? {}
    nextConfig = {
      ...nextConfig,
      access: {
        ...nextAccess,
        read: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: createFeatureStoresScopedReadAccess(),
        }),
        create: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: featureStoresCreateAccess,
          denyRestrictedWrite: true,
        }),
        update: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: createFeatureStoresScopedWriteAccess(),
          denyRestrictedWrite: true,
        }),
        delete: composeAdminAwareAccess({
          admin: adminBypass,
          base: createFeatureStoresScopedDeleteAccess(),
          denyRestrictedWrite: true,
        }),
      },
    }
  }

  if (slug === 'images') {
    const nextAccess = nextConfig.access ?? {}
    nextConfig = {
      ...nextConfig,
      access: {
        ...nextAccess,
        read: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: createImageReadAccess(),
        }),
        create: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: createImageCreateAccess,
          denyRestrictedWrite: true,
        }),
        update: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: createImageWriteAccess(),
          denyRestrictedWrite: true,
        }),
        delete: composeAdminAwareAccess({
          admin: adminBypass,
          base: createImageDeleteAccess(),
          denyRestrictedWrite: true,
        }),
      },
    }
  }

  if (
    isScopedManagedSlug(slug) &&
    slug !== 'feature_tags' &&
    slug !== 'images' &&
    slug !== 'staff-profiles' &&
    slug !== 'roles' &&
    slug !== 'access_grants'
  ) {
    const nextAccess = nextConfig.access ?? {}
    const scopedReadAccess = createScopedReadAccess(slug)
    const scopedWriteAccess = createScopedWriteAccess(slug)
    const scopedDeleteAccess = createScopedDeleteAccess(slug)

    nextConfig = {
      ...nextConfig,
      access: {
        ...nextAccess,
        read: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base:
            slug === 'stores'
              ? composePolicyAccessAny(
                  isPublicReadPolicyEnabled(slug)
                    ? createPublicTenantReadAccess(slug)
                    : undefined,
                  scopedReadAccess,
                  grantManagedStoresReadAccess,
                )
              : isPublicReadPolicyEnabled(slug)
                ? composePolicyAccessAny(
                    createPublicTenantReadAccess(slug),
                    scopedReadAccess,
                  )
                : scopedReadAccess,
        }),
        create: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: createScopedCreateAccess(slug),
          denyRestrictedWrite: true,
        }),
        update: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: scopedWriteAccess,
          denyRestrictedWrite: true,
        }),
        delete: composeAdminAwareAccess({
          admin: adminBypass,
          base: scopedDeleteAccess,
          denyRestrictedWrite: true,
        }),
      },
    }
  }

  if (
    slug !== 'users' &&
    slug !== 'profiles' &&
    slug !== 'feature_tags' &&
    slug !== 'images' &&
    slug !== 'tenants' &&
    slug !== 'access_grants' &&
    !isScopedManagedSlug(slug)
  ) {
    const nextAccess = nextConfig.access ?? {}
    nextConfig = {
      ...nextConfig,
      access: {
        ...nextAccess,
        read: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: nextAccess.read,
        }),
        create: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: nextAccess.create,
          denyRestrictedWrite: true,
        }),
        update: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: nextAccess.update,
          denyRestrictedWrite: true,
        }),
        delete: composeAdminAwareAccess({
          admin: adminBypass,
          base: nextAccess.delete,
          denyRestrictedWrite: true,
        }),
      },
    }
  }

  const wrappedConfig = withPermissionAccessSkeleton(nextConfig)
  const wrappedAccess = wrappedConfig.access ?? {}

  return {
    ...wrappedConfig,
    access: {
      ...wrappedAccess,
      read: wrappedAccess.read
        ? traceNamedAccess(wrappedConfig.slug, 'read', wrappedAccess.read)
        : wrappedAccess.read,
      create: wrappedAccess.create
        ? traceNamedAccess(wrappedConfig.slug, 'create', wrappedAccess.create)
        : wrappedAccess.create,
      update: wrappedAccess.update
        ? traceNamedAccess(wrappedConfig.slug, 'update', wrappedAccess.update)
        : wrappedAccess.update,
      delete: wrappedAccess.delete
        ? traceNamedAccess(wrappedConfig.slug, 'delete', wrappedAccess.delete)
        : wrappedAccess.delete,
    },
  } as T
}

export function withCollectionPolicySkeleton<T extends CollectionConfig>(
  config: T,
): T {
  return withCollectionPolicyAccess(config)
}

export function getCollectionPolicySnapshot(slug: string): CollectionPolicy {
  return getCollectionPolicy(slug)
}
