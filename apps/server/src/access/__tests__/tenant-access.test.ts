import { describe, expect, it } from 'vitest'

import {
  getAuthenticatedTenantId,
  getPublicTenantId,
  getRequestTenantId,
  syncTenantField,
  tenantBootstrapAccess,
  tenantCreateAccess,
  tenantReadAccess,
} from '../tenant-access'

describe('tenant access helpers', () => {
  it('getAuthenticatedTenantId reads req.user.tenant_id only', () => {
    expect(getAuthenticatedTenantId({ user: { tenant_id: 'tenant-a' } })).toBe(
      'tenant-a',
    )
    expect(getAuthenticatedTenantId({ headers: { 'x-tenant-id': 'tenant-b' } })).toBe(
      null,
    )
  })

  it('tenantReadAccess returns false when no authenticated or public tenant context exists', async () => {
    await expect(tenantReadAccess({ req: {} } as never)).resolves.toBe(false)
  })

  it('tenantReadAccess returns tenantWhere-style filter when authenticated tenant_id exists', async () => {
    await expect(
      tenantReadAccess({
        req: {
          user: {
            tenant_id: 'tenant-a',
          },
        },
      } as never),
    ).resolves.toEqual({
      tenant_id: {
        equals: 'tenant-a',
      },
    })
  })

  it('tenantReadAccess returns tenantWhere-style filter when guest provides x-tenant-id', async () => {
    await expect(
      tenantReadAccess({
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
  })

  it('getPublicTenantId resolves tenant slug through payload lookup', async () => {
    await expect(
      getPublicTenantId({
        headers: {
          'x-tenant-slug': 'tokyo',
        },
        payload: {
          find: async () => ({
            docs: [{ tenant_id: 'tenant-tokyo' }],
          }),
        },
      }),
    ).resolves.toBe('tenant-tokyo')
  })

  it('getRequestTenantId prefers authenticated tenant over public tenant context', async () => {
    await expect(
      getRequestTenantId({
        user: {
          tenant_id: 'tenant-auth',
        },
        headers: {
          'x-tenant-id': 'tenant-public',
        },
      }),
    ).resolves.toBe('tenant-auth')
  })

  it('tenantCreateAccess returns true when req.user.tenant_id or global admin exists', () => {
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
    expect(
      tenantCreateAccess({
        req: {
          user: {
            global_roles: ['system_admin'],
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
      req: {
        headers: {
          'x-tenant-id': 'tenant-public',
        },
      },
      value: 'tenant-b',
    } as never)

    expect(result).toBe('tenant-b')
  })

  it('syncTenantField preserves an explicit tenant value for system admin requests', () => {
    const result = syncTenantField({
      req: {
        user: {
          tenant_id: 'system',
          global_roles: ['system_admin'],
        },
      },
      value: 'tenant-target',
    } as never)

    expect(result).toBe('tenant-target')
  })
})
