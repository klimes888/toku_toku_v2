import { describe, expect, it } from 'vitest'

import {
  getCollectionPolicySnapshot,
  getFieldRestrictionHelperStatus,
  getPermissionPolicyHelperStatus,
  getPublicReadHelperStatus,
  isFieldRestrictionCandidate,
  isPublicReadExpected,
  withCollectionPolicySkeleton,
  withPermissionAccessSkeleton,
} from './policy-helpers'

describe('policy helpers', () => {
  it('identifies public-read candidates and expected collections from policy metadata', () => {
    expect(getPublicReadHelperStatus('stores')).toEqual({
      intent: 'expected',
      isCandidate: true,
      isExpected: true,
      isPolicyEnabled: false,
    })
    expect(getPublicReadHelperStatus('menus')).toEqual({
      intent: 'expected',
      isCandidate: true,
      isExpected: true,
      isPolicyEnabled: false,
    })
    expect(getPublicReadHelperStatus('reviews')).toEqual({
      intent: 'expected',
      isCandidate: true,
      isExpected: true,
      isPolicyEnabled: false,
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

  it('does not turn public-read metadata into active access behavior', () => {
    expect(getPublicReadHelperStatus('stores').isPolicyEnabled).toBe(false)
    expect(getPublicReadHelperStatus('menus').isPolicyEnabled).toBe(false)
    expect(getPublicReadHelperStatus('reviews').isPolicyEnabled).toBe(false)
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
    expect(withCollectionPolicySkeleton(config)).toBe(config)
  })
})
