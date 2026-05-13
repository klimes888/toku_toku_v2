import type { Access, CollectionConfig, Where } from 'payload'
import { tenantReadAccess } from './tenant-access'
import { getRequestTenantId } from './tenant-access'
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
          base: isPublicReadPolicyEnabled(slug)
            ? composePolicyAccessAny(createPublicTenantReadAccess(slug), scopedReadAccess)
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

  return withPermissionAccessSkeleton(nextConfig)
}

export function withCollectionPolicySkeleton<T extends CollectionConfig>(
  config: T,
): T {
  return withCollectionPolicyAccess(config)
}

export function getCollectionPolicySnapshot(slug: string): CollectionPolicy {
  return getCollectionPolicy(slug)
}
