import { describe, expect, it } from 'vitest'

import {
  syncTenantField,
  tenantBootstrapAccess,
  tenantCreateAccess,
  tenantReadAccess,
} from './tenant-access'

describe('tenant access helpers', () => {
  it('tenantReadAccess returns false when req.user is missing', () => {
    expect(tenantReadAccess({ req: {} } as never)).toBe(false)
  })

  it('tenantReadAccess returns tenantWhere-style filter when tenant_id exists', () => {
    expect(
      tenantReadAccess({
        req: {
          user: {
            tenant_id: 'tenant-a',
          },
        },
      } as never),
    ).toEqual({
      tenant_id: {
        equals: 'tenant-a',
      },
    })
  })

  it('tenantCreateAccess returns true only when req.user.tenant_id exists', () => {
    expect(tenantCreateAccess({ req: {} } as never)).toBe(false)
    expect(
      tenantCreateAccess({
        req: {
          user: {
            tenant_id: 'tenant-a',
          },
        },
      } as never),
    ).toBe(true)
  })

  it('tenantBootstrapAccess currently matches tenantCreateAccess behavior', () => {
    const argsWithTenant = {
      req: {
        user: {
          tenant_id: 'tenant-a',
        },
      },
    } as never
    const argsWithoutTenant = { req: {} } as never

    expect(tenantBootstrapAccess(argsWithTenant)).toBe(
      tenantCreateAccess(argsWithTenant),
    )
    expect(tenantBootstrapAccess(argsWithoutTenant)).toBe(
      tenantCreateAccess(argsWithoutTenant),
    )
  })

  it('syncTenantField overwrites the existing value when req.user.tenant_id exists', () => {
    const result = syncTenantField({
      req: {
        user: {
          tenant_id: 'tenant-a',
        },
      },
      value: 'tenant-b',
    } as never)

    expect(result).toBe('tenant-a')
  })

  it('syncTenantField keeps the existing value when req.user.tenant_id is missing', () => {
    const result = syncTenantField({
      req: {},
      value: 'tenant-b',
    } as never)

    expect(result).toBe('tenant-b')
  })
})
