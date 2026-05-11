import type { Access, CollectionConfig } from 'payload'
import { tenantReadAccess } from './tenant-access'
import {
  isRestrictedAccount,
  isSuspendedLikeAccount,
  isSystemAdmin,
  isSystemOperator,
  isSystemOwner,
} from './roles'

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

    if (options.admin && (await options.admin(args))) {
      return true
    }

    if (options.operator && (await options.operator(args))) {
      return true
    }

    if (options.denyRestrictedWrite && isRestrictedAccount(args.req)) {
      return false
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
  return (
    policy.publicReadIntent === 'expected' && policy.tenantWrapper === 'apply'
  )
}

function canCreateUserAccount(req: { user?: unknown } | null | undefined): boolean {
  return isSystemAdmin(req)
}

const systemAdminManagedSlugs = new Set([
  'tenants',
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
  'ratings',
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
  'ratings',
])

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

  if (isPublicReadPolicyEnabled(slug)) {
    nextConfig = {
      ...nextConfig,
      access: {
        ...access,
        read: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: tenantReadAccess,
        }),
        create: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: access.create,
          denyRestrictedWrite: true,
        }),
        update: composeAdminAwareAccess({
          admin: adminBypass,
          operator: operatorBypass,
          base: access.update,
          denyRestrictedWrite: true,
        }),
        delete: composeAdminAwareAccess({
          admin: adminBypass,
          base: access.delete,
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
          base: composePolicyAccess(userSelfAccess, nextAccess.read),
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

  if (slug !== 'users' && slug !== 'profiles' && !isPublicReadPolicyEnabled(slug)) {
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
