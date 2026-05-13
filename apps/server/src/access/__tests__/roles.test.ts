import { describe, expect, it } from 'vitest'

import {
  canAccessAdminByAccountType,
  getAccountStatus,
  getAccountType,
  getGlobalRoles,
  hasGlobalRole,
  isRestrictedAccount,
  isSuspendedLikeAccount,
  isSystemAdmin,
  isSystemOperator,
  isSystemOwner,
} from '../roles'

describe('global role helpers', () => {
  it('reads global roles from req.user', () => {
    const req = {
      user: {
        global_roles: ['system_admin'],
      },
    }

    expect(getGlobalRoles(req)).toEqual(['system_admin'])
    expect(hasGlobalRole(req, 'system_admin')).toBe(true)
    expect(hasGlobalRole(req, 'system_owner')).toBe(false)
  })

  it('treats system_owner as highest role', () => {
    const req = {
      user: {
        global_roles: ['system_owner'],
      },
    }

    expect(isSystemOwner(req)).toBe(true)
    expect(isSystemAdmin(req)).toBe(true)
    expect(isSystemOperator(req)).toBe(true)
  })

  it('treats system_admin as admin and operator, but not owner', () => {
    const req = {
      user: {
        global_roles: ['system_admin'],
      },
    }

    expect(isSystemOwner(req)).toBe(false)
    expect(isSystemAdmin(req)).toBe(true)
    expect(isSystemOperator(req)).toBe(true)
  })

  it('reads account status and restriction flags', () => {
    expect(
      getAccountStatus({
        user: {
          account_status: 'restricted',
        },
      }),
    ).toBe('restricted')
    expect(
      isRestrictedAccount({
        user: {
          account_status: 'restricted',
        },
      }),
    ).toBe(true)
    expect(
      isSuspendedLikeAccount({
        user: {
          account_status: 'suspended',
        },
      }),
    ).toBe(true)
    expect(
      isSuspendedLikeAccount({
        user: {
          account_status: 'banned',
        },
      }),
    ).toBe(true)
  })

  it('allows admin access only for staff and system account types', () => {
    expect(
      getAccountType({
        user: {
          account_type: 'staff',
        },
      }),
    ).toBe('staff')

    expect(
      canAccessAdminByAccountType({
        user: {
          account_type: 'system',
        },
      }),
    ).toBe(true)

    expect(
      canAccessAdminByAccountType({
        user: {
          account_type: 'staff',
        },
      }),
    ).toBe(true)

    expect(
      canAccessAdminByAccountType({
        user: {
          account_type: 'consumer',
        },
      }),
    ).toBe(false)

    expect(canAccessAdminByAccountType(null)).toBe(false)
  })
})
