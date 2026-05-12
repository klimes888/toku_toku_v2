import { describe, expect, it, vi } from 'vitest'

import { can, canAccessAdminUi } from '../can'

type GrantDoc = {
  tenant_id?: string
  role?: string
  status?: string
  store?: string | { id?: string }
}

function createReq(grants: GrantDoc[] = [], user: Record<string, unknown> = {}) {
  return {
    user: {
      id: 'user-1',
      tenant_id: 'tenant-a',
      account_status: 'active',
      global_roles: [],
      ...user,
    },
    payload: {
      find: vi.fn(async ({ collection, where }: { collection: string; where: unknown }) => {
        if (collection === 'access_grants') {
          return { docs: grants }
        }

        if (collection === 'tenants') {
          const whereObj = where as { slug?: { equals?: string } }
          if (whereObj?.slug?.equals === 'tenant-a') {
            return { docs: [{ tenant_id: 'tenant-a' }] }
          }
        }

        return { docs: [] }
      }),
    },
  }
}

describe('can()', () => {
  it('allows system admin to manage stores and access admin ui', async () => {
    const req = createReq([], {
      global_roles: ['system_admin'],
    })

    await expect(
      can(req, {
        resource: 'stores',
        action: 'update',
      }),
    ).resolves.toBe(true)

    await expect(canAccessAdminUi(req, 'stores')).resolves.toBe(true)
  })

  it('allows system operator on operational resources but not user admin', async () => {
    const req = createReq([], {
      global_roles: ['system_operator'],
    })

    await expect(
      can(req, {
        resource: 'feature_stores',
        action: 'read',
      }),
    ).resolves.toBe(true)

    await expect(
      can(req, {
        resource: 'users',
        action: 'read',
        subjectUserId: 'user-2',
      }),
    ).resolves.toBe(false)
  })

  it('keeps self-scoped users access for normal members', async () => {
    const req = createReq()

    await expect(
      can(req, {
        resource: 'users',
        action: 'read',
        subjectUserId: 'user-1',
      }),
    ).resolves.toBe(true)

    await expect(
      can(req, {
        resource: 'users',
        action: 'update',
        subjectUserId: 'user-2',
      }),
    ).resolves.toBe(false)

    await expect(canAccessAdminUi(req, 'users')).resolves.toBe(false)
  })

  it('enforces tenant-scoped permissions for tenant roles', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_admin',
        status: 'active',
      },
    ])

    await expect(
      can(req, {
        resource: 'stores',
        action: 'update',
        tenantId: 'tenant-a',
      }),
    ).resolves.toBe(true)

    await expect(
      can(req, {
        resource: 'stores',
        action: 'update',
        tenantId: 'tenant-b',
      }),
    ).resolves.toBe(false)
  })

  it('enforces read-only tenant viewer access', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_viewer',
        status: 'active',
      },
    ])

    await expect(
      can(req, {
        resource: 'reviews',
        action: 'read',
        tenantId: 'tenant-a',
      }),
    ).resolves.toBe(true)

    await expect(
      can(req, {
        resource: 'reviews',
        action: 'update',
        tenantId: 'tenant-a',
      }),
    ).resolves.toBe(false)

    await expect(
      canAccessAdminUi(req, 'reviews', {
        tenantId: 'tenant-a',
      }),
    ).resolves.toBe(true)
  })

  it('enforces store-scoped permissions for store admins', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'store_admin',
        status: 'active',
        store: 'store-1',
      },
    ])

    await expect(
      can(req, {
        resource: 'reviews',
        action: 'update',
        storeId: 'store-1',
      }),
    ).resolves.toBe(true)

    await expect(
      can(req, {
        resource: 'reviews',
        action: 'update',
        storeId: 'store-2',
      }),
    ).resolves.toBe(false)
  })

  it('allows tenant and store admins to manage access grants only inside their scope', async () => {
    const tenantReq = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_admin',
        status: 'active',
      },
    ])
    const storeReq = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'store_admin',
        status: 'active',
        store: 'store-1',
      },
    ])

    await expect(
      can(tenantReq, {
        resource: 'access_grants',
        action: 'create',
        tenantId: 'tenant-a',
      }),
    ).resolves.toBe(true)

    await expect(
      can(tenantReq, {
        resource: 'access_grants',
        action: 'create',
        tenantId: 'tenant-b',
      }),
    ).resolves.toBe(false)

    await expect(
      can(storeReq, {
        resource: 'access_grants',
        action: 'update',
        storeId: 'store-1',
      }),
    ).resolves.toBe(true)

    await expect(
      can(storeReq, {
        resource: 'access_grants',
        action: 'update',
        storeId: 'store-2',
      }),
    ).resolves.toBe(false)
  })

  it('lets tenant admin manage roles only inside their own tenant and keeps store admin out of role definition UI', async () => {
    const tenantReq = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_admin',
        status: 'active',
      },
    ])
    const storeReq = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'store_admin',
        status: 'active',
        store: 'store-1',
      },
    ])

    await expect(
      can(tenantReq, {
        resource: 'roles',
        action: 'read',
      }),
    ).resolves.toBe(true)

    await expect(
      can(tenantReq, {
        resource: 'roles',
        action: 'update',
        tenantId: 'tenant-a',
      }),
    ).resolves.toBe(true)

    await expect(
      can(tenantReq, {
        resource: 'roles',
        action: 'update',
        tenantId: 'tenant-b',
      }),
    ).resolves.toBe(false)

    await expect(canAccessAdminUi(storeReq, 'roles')).resolves.toBe(false)
  })

  it('uses tenant context for guest public reads and denies guest admin ui access', async () => {
    const req = {
      headers: {
        'x-tenant-id': 'tenant-a',
      },
    }

    await expect(
      can(req, {
        resource: 'stores',
        action: 'read',
      }),
    ).resolves.toBe(true)

    await expect(canAccessAdminUi(req, 'stores')).resolves.toBe(false)
  })

  it('denies guest public reads without tenant context', async () => {
    await expect(
      can(
        {},
        {
          resource: 'stores',
          action: 'read',
        },
      ),
    ).resolves.toBe(false)
  })

  it('keeps shared masters public without tenant context', async () => {
    await expect(
      can(
        {},
        {
          resource: 'genres',
          action: 'read',
        },
      ),
    ).resolves.toBe(true)
  })

  it('blocks restricted writes and suspended reads', async () => {
    const restrictedReq = createReq([], {
      account_status: 'restricted',
    })
    const suspendedReq = createReq([], {
      account_status: 'suspended',
      global_roles: ['system_admin'],
    })

    await expect(
      can(restrictedReq, {
        resource: 'stores',
        action: 'update',
        tenantId: 'tenant-a',
      }),
    ).resolves.toBe(false)

    await expect(
      can(suspendedReq, {
        resource: 'stores',
        action: 'read',
        tenantId: 'tenant-a',
      }),
    ).resolves.toBe(false)
  })

  it('supports target-aware feature tag and image checks', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'store_admin',
        status: 'active',
        store: 'store-1',
      },
    ])

    await expect(
      can(req, {
        resource: 'feature_tags',
        action: 'update',
        targetRelationTo: 'stores',
        storeId: 'store-1',
      }),
    ).resolves.toBe(true)

    await expect(
      can(req, {
        resource: 'feature_tags',
        action: 'update',
        targetRelationTo: 'users',
        subjectUserId: 'user-1',
      }),
    ).resolves.toBe(true)

    await expect(
      can(req, {
        resource: 'images',
        action: 'read',
        targetRelationTo: 'profiles',
        subjectUserId: 'user-2',
      }),
    ).resolves.toBe(false)
  })
})
