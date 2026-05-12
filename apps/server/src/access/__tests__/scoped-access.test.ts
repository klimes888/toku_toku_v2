import { describe, expect, it, vi } from 'vitest'

import {
  canCreateAccessGrant,
  canCreateWithScopedAccess,
  canManageStore,
  canManageTenant,
  getAccessGrantAdminWhere,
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

function createScopedReq(grants: GrantDoc[], user: Record<string, unknown> = {}) {
  return {
    user: {
      id: 'user-1',
      tenant_id: 'tenant-a',
      ...user,
    },
    payload: {
      find: vi.fn(async () => ({
        docs: grants,
      })),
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

    await expect(getScopedReadWhere(req, 'feature_tags')).resolves.toEqual({
      tenant_id: {
        in: ['tenant-a'],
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

  it('returns tenant-admin where filters for access grant administration', async () => {
    const req = createScopedReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_owner',
        status: 'active',
      },
    ])

    await expect(getAccessGrantAdminWhere(req)).resolves.toEqual({
      tenant_id: {
        in: ['tenant-a'],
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
