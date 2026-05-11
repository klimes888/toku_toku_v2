import type { Access, CollectionConfig } from 'payload'
import { tenantReadAccess } from './tenant-access'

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

  if (isPublicReadPolicyEnabled(slug)) {
    nextConfig = {
      ...nextConfig,
      access: {
        ...access,
        read: tenantReadAccess,
      },
    }
  }

  if (slug === 'users') {
    const nextAccess = nextConfig.access ?? {}
    nextConfig = {
      ...nextConfig,
      access: {
        ...nextAccess,
        read: composePolicyAccess(userSelfAccess, nextAccess.read),
        update: composePolicyAccess(userSelfAccess, nextAccess.update),
        create: async () => false,
        delete: async () => false,
      },
    }
  }

  if (slug === 'profiles') {
    const nextAccess = nextConfig.access ?? {}
    nextConfig = {
      ...nextConfig,
      access: {
        ...nextAccess,
        read: composePolicyAccess(profileSelfAccess, nextAccess.read),
        update: composePolicyAccess(profileSelfAccess, nextAccess.update),
        create: async () => false,
        delete: async () => false,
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
