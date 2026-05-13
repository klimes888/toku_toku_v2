import { describe, expect, it, vi } from 'vitest'

import {
  canCreateAccessGrant,
  canCreateWithScopedAccess,
  canManageStore,
  canManageTenant,
  getAccessGrantAdminWhere,
  getGrantedStoreIds,
  getGrantedTenantIds,
  getScopedReadWhere,
  getScopedWriteWhere,
  hasScopedRole,
} from '../scoped-access'

type GrantDoc = {
  tenant_id?: string
  role?: string
  status?: string
  store?: string | { id?: string }
}

function createScopedReq(
  grants: GrantDoc[],
  user: Record<string, unknown> = {},
  tenantStores: Array<{ id: string; tenant_id: string }> = [
    { id: 'store-1', tenant_id: 'tenant-a' },
  ],
) {
  return {
    user: {
      id: 'user-1',
      tenant_id: 'tenant-a',
      ...user,
    },
    payload: {
      find: vi.fn(async ({ collection, where }) => {
        if (collection === 'stores') {
          const tenantIds =
            where &&
            typeof where === 'object' &&
            'tenant_id' in where &&
            where.tenant_id &&
            typeof where.tenant_id === 'object' &&
            'in' in where.tenant_id &&
            Array.isArray(where.tenant_id.in)
              ? where.tenant_id.in
              : []

          return {
            docs: tenantStores.filter((store) => tenantIds.includes(store.tenant_id)),
          }
        }

        if (collection === 'tenants') {
          const tenantIdByKey =
            where &&
            typeof where === 'object' &&
            'tenant_id' in where &&
            where.tenant_id &&
            typeof where.tenant_id === 'object' &&
            'equals' in where.tenant_id &&
            typeof where.tenant_id.equals === 'string'
              ? where.tenant_id.equals
              : null

          const tenantIdById =
            where &&
            typeof where === 'object' &&
            'id' in where &&
            where.id &&
            typeof where.id === 'object' &&
            'equals' in where.id &&
            typeof where.id.equals === 'string'
              ? where.id.equals
              : null

          const docs = tenantStores
            .map((store) => ({
              id: `${store.tenant_id}-doc`,
              tenant_id: store.tenant_id,
            }))
            .filter(
              (tenant, index, array) =>
                array.findIndex((candidate) => candidate.tenant_id === tenant.tenant_id) ===
                index,
            )

          return {
            docs: docs.filter(
              (tenant) =>
                tenant.tenant_id === tenantIdByKey || tenant.id === tenantIdById,
            ),
          }
        }

        return {
          docs: grants,
        }
      }),
    },
  }
}

describe('scoped access helpers', () => {
  it('returns tenant-scoped read filters for tenant viewer grants', async () => {
    const req = createScopedReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_viewer',
        status: 'active',
      },
    ])

    await expect(getScopedReadWhere(req, 'payments')).resolves.toEqual({
      store: {
        in: ['store-1'],
      },
    })
  })

  it('returns store-scoped read filters for store viewer grants', async () => {
    const req = createScopedReq([
      {
        tenant_id: 'tenant-a',
        role: 'store_viewer',
        status: 'active',
        store: 'store-1',
      },
    ])

    await expect(getScopedReadWhere(req, 'menus')).resolves.toEqual({
      store: {
        in: ['store-1'],
      },
    })
  })

  it('ignores disabled grants for write access', async () => {
    const req = createScopedReq([
      {
        tenant_id: 'tenant-a',
        role: 'store_manager',
        status: 'disabled',
        store: 'store-1',
      },
    ])

    await expect(getScopedWriteWhere(req, 'menus')).resolves.toBe(false)
  })

  it('allows scoped create for matching store grants and rejects other stores', async () => {
    const req = createScopedReq([
      {
        tenant_id: 'tenant-a',
        role: 'store_admin',
        status: 'active',
        store: 'store-1',
      },
    ])

    await expect(
      canCreateWithScopedAccess({
        req,
        slug: 'menus',
        data: {
          store: 'store-1',
        },
      }),
    ).resolves.toBe(true)

    await expect(
      canCreateWithScopedAccess({
        req,
        slug: 'menus',
        data: {
          store: 'store-2',
        },
      }),
    ).resolves.toBe(false)
  })

  it('allows tenant admin to create grants only inside their tenant', async () => {
    const req = createScopedReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_admin',
        status: 'active',
      },
    ])

    await expect(
      canCreateAccessGrant({
        req,
        data: {
          tenant_id: 'tenant-a',
        },
      }),
    ).resolves.toBe(true)

    await expect(
      canCreateAccessGrant({
        req,
        data: {
          tenant_id: 'tenant-b',
        },
      }),
    ).resolves.toBe(false)
  })

  it('allows store admin to create grants only inside their store scope', async () => {
    const req = createScopedReq([
      {
        tenant_id: 'tenant-a',
        role: 'store_admin',
        status: 'active',
        store: 'store-1',
      },
    ])

    await expect(
      canCreateAccessGrant({
        req,
        data: {
          tenant_id: 'tenant-a',
          store: 'store-1',
        },
      }),
    ).resolves.toBe(true)

    await expect(
      canCreateAccessGrant({
        req,
        data: {
          tenant_id: 'tenant-a',
          store: 'store-2',
        },
      }),
    ).resolves.toBe(false)
  })

  it('returns tenant-admin where filters for access grant administration', async () => {
    const req = createScopedReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_owner',
        status: 'active',
      },
    ])

    await expect(getAccessGrantAdminWhere(req)).resolves.toEqual({
      tenant: {
        in: ['tenant-a-doc'],
      },
    })
  })

  it('reuses one access context across repeated permission lookups in the same request', async () => {
    const req = createScopedReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_admin',
        status: 'active',
      },
    ])

    await expect(getGrantedTenantIds(req, 'stores', 'read')).resolves.toEqual([
      'tenant-a',
    ])
    await expect(getGrantedTenantIds(req, 'stores', 'update')).resolves.toEqual([
      'tenant-a',
    ])
    await expect(getGrantedStoreIds(req, 'stores', 'read')).resolves.toEqual([])

    const findCalls = (req.payload.find as ReturnType<typeof vi.fn>).mock.calls
    const accessGrantCalls = findCalls.filter(
      ([args]) => args && typeof args === 'object' && args.collection === 'access_grants',
    )
    const roleCalls = findCalls.filter(
      ([args]) => args && typeof args === 'object' && args.collection === 'roles',
    )

    expect(accessGrantCalls).toHaveLength(1)
    expect(roleCalls).toHaveLength(0)
  })

  it('returns store-scoped where filters for store admin access grant administration', async () => {
    const req = createScopedReq([
      {
        tenant_id: 'tenant-a',
        role: 'store_admin',
        status: 'active',
        store: 'store-1',
      },
    ])

    await expect(getAccessGrantAdminWhere(req)).resolves.toEqual({
      store: {
        in: ['store-1'],
      },
    })
  })

  it('exposes role and scope helpers for future can() composition', async () => {
    const req = createScopedReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_admin',
        status: 'active',
      },
      {
        tenant_id: 'tenant-a',
        role: 'store_admin',
        status: 'active',
        store: 'store-1',
      },
    ])

    await expect(hasScopedRole(req, ['tenant_admin'])).resolves.toBe(true)
    await expect(canManageTenant(req, 'tenant-a')).resolves.toBe(true)
    await expect(canManageStore(req, 'store-1')).resolves.toBe(true)
    await expect(canManageStore(req, 'store-2')).resolves.toBe(false)
  })
})
