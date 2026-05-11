import type { CollectionConfig } from 'payload'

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
  isPolicyEnabled: false
}

export type PermissionPolicyHelperStatus = {
  need: PermissionPolicyNeed
  requiresPolicy: boolean
  isPolicyEnabled: false
}

export type FieldRestrictionHelperStatus = {
  need: FieldRestrictionNeed
  isCandidate: boolean
  isRequired: boolean
  isPolicyEnabled: false
}

export function getPublicReadHelperStatus(slug: string): PublicReadHelperStatus {
  const policy = getCollectionPolicy(slug)

  return {
    intent: policy.publicReadIntent,
    isCandidate: policy.publicReadIntent !== 'none',
    isExpected: policy.publicReadIntent === 'expected',
    isPolicyEnabled: false,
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

export function withCollectionPolicySkeleton<T extends CollectionConfig>(
  config: T,
): T {
  return withPermissionAccessSkeleton(config)
}

export function getCollectionPolicySnapshot(slug: string): CollectionPolicy {
  return getCollectionPolicy(slug)
}
