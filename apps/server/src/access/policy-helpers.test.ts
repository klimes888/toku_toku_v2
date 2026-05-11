import { describe, expect, it } from 'vitest'
import type { CollectionConfig } from 'payload'

import {
  getCollectionPolicySnapshot,
  getFieldRestrictionHelperStatus,
  getPermissionPolicyHelperStatus,
  getPublicReadHelperStatus,
  isFieldRestrictionCandidate,
  isPublicReadExpected,
  withCollectionPolicyAccess,
  withCollectionPolicySkeleton,
  withPermissionAccessSkeleton,
} from './policy-helpers'

describe('policy helpers', () => {
  it('identifies public-read candidates and expected collections from policy metadata', () => {
    expect(getPublicReadHelperStatus('stores')).toEqual({
      intent: 'expected',
      isCandidate: true,
      isExpected: true,
      isPolicyEnabled: true,
    })
    expect(getPublicReadHelperStatus('menus')).toEqual({
      intent: 'expected',
      isCandidate: true,
      isExpected: true,
      isPolicyEnabled: true,
    })
    expect(getPublicReadHelperStatus('reviews')).toEqual({
      intent: 'expected',
      isCandidate: true,
      isExpected: true,
      isPolicyEnabled: true,
    })
    expect(getPublicReadHelperStatus('feature_stores')).toEqual({
      intent: 'none',
      isCandidate: false,
      isExpected: false,
      isPolicyEnabled: false,
    })
    expect(isPublicReadExpected('stores')).toBe(true)
    expect(isPublicReadExpected('feature_stores')).toBe(false)
  })

  it('marks expected public collections as actively opened by policy', () => {
    expect(getPublicReadHelperStatus('stores').isPolicyEnabled).toBe(true)
    expect(getPublicReadHelperStatus('menus').isPolicyEnabled).toBe(true)
    expect(getPublicReadHelperStatus('reviews').isPolicyEnabled).toBe(true)
    expect(getPublicReadHelperStatus('feature_stores').isPolicyEnabled).toBe(false)
  })

  it('reads permission-policy metadata without enforcing it', () => {
    expect(getPermissionPolicyHelperStatus('stores')).toEqual({
      need: 'required',
      requiresPolicy: true,
      isPolicyEnabled: false,
    })
    expect(getPermissionPolicyHelperStatus('ranking_factors')).toEqual({
      need: 'candidate',
      requiresPolicy: true,
      isPolicyEnabled: false,
    })
  })

  it('reads field-restriction metadata without adding field access rules', () => {
    expect(getFieldRestrictionHelperStatus('users')).toEqual({
      need: 'required',
      isCandidate: true,
      isRequired: true,
      isPolicyEnabled: false,
    })
    expect(getFieldRestrictionHelperStatus('feature_tags')).toEqual({
      need: 'candidate',
      isCandidate: true,
      isRequired: false,
      isPolicyEnabled: false,
    })
    expect(getFieldRestrictionHelperStatus('menus')).toEqual({
      need: 'none',
      isCandidate: false,
      isRequired: false,
      isPolicyEnabled: false,
    })
    expect(isFieldRestrictionCandidate('profiles')).toBe(true)
    expect(isFieldRestrictionCandidate('menus')).toBe(false)
  })

  it('exposes the same policy snapshot used by the collection registry', () => {
    expect(getCollectionPolicySnapshot('images')).toMatchObject({
      sensitivity: 'sensitive',
      fieldRestriction: 'required',
    })
  })

  it('keeps permission wrapper skeleton as a no-op', () => {
    const config = {
      slug: 'stores',
      access: {
        read: () => true,
      },
      fields: [],
    } as never

    expect(withPermissionAccessSkeleton(config)).toBe(config)
  })

  it('applies collection policy access for public and self-scoped collections', async () => {
    const publicCollection = withCollectionPolicyAccess({
      slug: 'stores',
      access: {
        read: async () => false,
      },
      fields: [],
    } as CollectionConfig)

    await expect(publicCollection.access?.read?.({ req: {} } as never)).resolves.toBe(
      false,
    )
    await expect(
      publicCollection.access?.read?.({
        req: {
          headers: {
            'x-tenant-id': 'tenant-public',
          },
        },
      } as never),
    ).resolves.toEqual({
      tenant_id: {
        equals: 'tenant-public',
      },
    })

    const userCollection = withCollectionPolicySkeleton({
      slug: 'users',
      access: {},
      fields: [],
    } as CollectionConfig)

    await expect(userCollection.access?.read?.({ req: {} } as never)).resolves.toBe(
      false,
    )
    await expect(
      userCollection.access?.read?.({
        req: {
          user: {
            id: 'user-1',
          },
        },
      } as never),
    ).resolves.toEqual({
      id: {
        equals: 'user-1',
      },
    })

    await expect(
      userCollection.access?.create?.({
        req: {
          user: {
            id: 'user-1',
          },
        },
      } as never),
    ).resolves.toBe(false)
  })
})
