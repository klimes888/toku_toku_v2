import { getAccessResults } from 'payload'
import { describe, expect, it } from 'vitest'

import { Users } from '@/collections/Collections'
import { Permissions } from '@/collections/System/Permissions'
import { createTenantCollection } from '@/collections/shared'
import { Roles } from './index'

const readAccess = Roles.access?.read
const createAccess = Roles.access?.create
const updateAccess = Roles.access?.update
const beforeValidate = Roles.hooks?.beforeValidate?.[0]
const tenantField = Roles.fields?.find(
  (field) => 'name' in field && field.name === 'tenant',
) as
  | {
      filterOptions?: (args: { req: unknown }) => Promise<unknown>
    }
  | undefined

function createReq(
  grants: unknown[],
  tenantDocs: Array<{ id: string; tenant_id: string }> = [
    { id: 'tenant-doc-a', tenant_id: 'tenant-a' },
  ],
  user: Record<string, unknown> = {},
) {
  return {
    user: {
      id: 'user-1',
      global_roles: [],
      ...user,
    },
    payload: {
      find: async ({
        collection,
        where,
      }: {
        collection: string
        where?: {
          tenant_id?: { in?: string[] }
          and?: Array<{
            key?: { equals?: string }
            tenant?: { equals?: string }
            is_system_template?: { equals?: boolean }
          }>
        }
      }) => {
        if (collection === 'access_grants') {
          return { docs: grants }
        }

        if (collection === 'tenants') {
          const tenantIds = where?.tenant_id?.in ?? []
          const singleTenantId =
            where &&
            typeof where === 'object' &&
            'tenant_id' in where &&
            where.tenant_id &&
            typeof where.tenant_id === 'object' &&
            'equals' in where.tenant_id &&
            typeof where.tenant_id.equals === 'string'
              ? where.tenant_id.equals
              : null
          const singleId =
            where &&
            typeof where === 'object' &&
            'id' in where &&
            where.id &&
            typeof where.id === 'object' &&
            'equals' in where.id &&
            typeof where.id.equals === 'string'
              ? where.id.equals
              : null
          return {
            docs: tenantDocs.filter(
              (tenant) =>
                tenantIds.includes(tenant.tenant_id) ||
                tenant.tenant_id === singleTenantId ||
                tenant.id === singleId,
            ),
          }
        }

        if (collection === 'roles') {
          const key = where?.and?.find((clause) => clause.key)?.key?.equals
          const tenant = where?.and?.find((clause) => clause.tenant)?.tenant?.equals
          const isSystemTemplate = where?.and?.find(
            (clause) => clause.is_system_template,
          )?.is_system_template?.equals

          if (key === 'duplicate-role') {
            if (tenant === 'tenant-doc-a' || isSystemTemplate === true) {
              return { docs: [{ id: 'existing-role' }] }
            }
          }

          return { docs: [] }
        }

        return { docs: [] }
      },
    },
  }
}

describe('Roles collection access', () => {
  it('lets tenant admin read system templates and own tenant custom roles', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_admin',
        status: 'active',
      },
    ])

    await expect(readAccess?.({ req } as never)).resolves.toEqual({
      or: [
        {
          is_system_template: {
            equals: true,
          },
        },
        {
          tenant: {
            in: ['tenant-doc-a'],
          },
        },
      ],
    })
  })

  it('lets store admin read same-tenant roles but not create them', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'store_admin',
        status: 'active',
        store: 'store-1',
      },
    ])

    await expect(readAccess?.({ req } as never)).resolves.toEqual({
      or: [
        {
          is_system_template: {
            equals: true,
          },
        },
        {
          tenant: {
            in: ['tenant-doc-a'],
          },
        },
      ],
    })

    await expect(
      createAccess?.({
        req,
        data: {
          key: 'store-custom-role',
          tenant: 'tenant-doc-a',
          is_system_template: false,
        },
      } as never),
    ).resolves.toBe(false)
  })

  it('lets tenant admin create custom roles only inside their tenant', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_admin',
        status: 'active',
      },
    ])

    await expect(
      createAccess?.({
        req,
        data: {
          key: 'tenant-custom-role',
          tenant: 'tenant-doc-a',
          is_system_template: false,
          rank: 3,
        },
      } as never),
    ).resolves.toBe(true)

    await expect(
      createAccess?.({
        req,
        data: {
          key: 'tenant-custom-role',
          tenant: 'tenant-doc-b',
          is_system_template: false,
          rank: 3,
        },
      } as never),
    ).resolves.toBe(false)
  })

  it('returns true for generic create permission checks when the user can create roles in at least one tenant', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_owner',
        status: 'active',
      },
    ])

    await expect(
      createAccess?.({
        req,
      } as never),
    ).resolves.toBe(true)
  })

  it('treats empty create-page draft data as a generic create check', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_owner',
        status: 'active',
      },
    ])

    await expect(
      createAccess?.({
        req,
        data: {},
      } as never),
    ).resolves.toBe(true)
  })

  it('limits tenant relationship options to writable tenants for tenant admins', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_admin',
        status: 'active',
      },
    ])

    await expect(
      tenantField?.filterOptions?.({
        req,
      } as never),
    ).resolves.toEqual({
      id: {
        in: ['tenant-doc-a'],
      },
    })
  })

  it('keeps tenant admin from creating system template roles and limits update scope', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_admin',
        status: 'active',
      },
    ])

    await expect(
      createAccess?.({
        req,
        data: {
          key: 'forbidden-template',
          is_system_template: true,
        },
      } as never),
    ).resolves.toBe(false)

    await expect(updateAccess?.({ req } as never)).resolves.toEqual({
      and: [
        {
          is_system_template: {
            equals: false,
          },
        },
        {
          tenant: {
            in: ['tenant-doc-a'],
          },
        },
      ],
    })
  })
})

describe('Roles validation', () => {
  it('requires tenant for tenant custom roles and blocks tenant admin from system templates', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_admin',
        status: 'active',
      },
    ])

    await expect(
      beforeValidate?.({
        data: {
          key: 'tenant-role-no-tenant',
          is_system_template: false,
          rank: 3,
        },
        req,
      } as never),
    ).rejects.toThrow('tenant custom role에는 tenant가 필요합니다.')

    await expect(
      beforeValidate?.({
        data: {
          key: 'tenant-tries-template',
          is_system_template: true,
          rank: 3,
        },
        req,
      } as never),
    ).rejects.toThrow('system template role은 system admin만 관리할 수 있습니다.')
  })

  it('blocks duplicate keys inside the same tenant scope', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_admin',
        status: 'active',
      },
    ])

    await expect(
      beforeValidate?.({
        data: {
          key: 'duplicate-role',
          tenant: 'tenant-doc-a',
          is_system_template: false,
          rank: 3,
        },
        req,
      } as never),
    ).rejects.toThrow('같은 tenant 안에 동일한 key의 role이 이미 존재합니다.')
  })

  it('prevents tenant admin from creating a same-rank tenant role', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_admin',
        status: 'active',
      },
    ])

    await expect(
      beforeValidate?.({
        data: {
          key: 'tenant-admin-like-role',
          tenant: 'tenant-doc-a',
          is_system_template: false,
          rank: 2,
        },
        req,
      } as never),
    ).rejects.toThrow('자기보다 높거나 같은 등급의 역할은 만들거나 수정할 수 없습니다.')
  })

  it('allows rank-1 tenant owner to create a same-rank tenant custom role', async () => {
    const req = createReq([
      {
        tenant_id: 'tenant-a',
        role: 'tenant_owner',
        status: 'active',
      },
    ])

    await expect(
      beforeValidate?.({
        data: {
          key: 'tenant-owner-like-role',
          tenant: 'tenant-doc-a',
          is_system_template: false,
          rank: 1,
        },
        req,
      } as never),
    ).resolves.toMatchObject({
      key: 'tenant-owner-like-role',
      tenant: 'tenant-doc-a',
      is_system_template: false,
      rank: 1,
    })
  })

  it('allows rank-1 tenant owner to create a custom role even when the grant stores role as an ID', async () => {
    const req = createReq(
      [
        {
          tenant_id: 'tenant-a',
          role: 9,
          status: 'active',
        },
      ],
      [{ id: 'tenant-doc-a', tenant_id: 'tenant-a' }],
    )

    req.payload.find = async ({
      collection,
      where,
    }: {
      collection: string
      where?: {
        id?: { equals?: number | string }
        tenant_id?: { in?: string[] }
        and?: Array<{
          key?: { equals?: string }
          tenant?: { equals?: string }
          is_system_template?: { equals?: boolean }
        }>
      }
    }) => {
      if (collection === 'access_grants') {
        return {
          docs: [
            {
              tenant_id: 'tenant-a',
              role: 9,
              status: 'active',
            },
          ],
        }
      }

      if (collection === 'roles' && where?.id?.equals === 9) {
        return {
          docs: [
            {
              id: 9,
              key: 'tenant_owner',
              scope_type: 'tenant',
              authority_level: 'owner',
              rank: 1,
              permissions: [
                { key: 'roles.read' },
                { key: 'roles.create' },
                { key: 'roles.update' },
              ],
            },
          ],
        }
      }

      if (collection === 'tenants') {
        return {
          docs: [{ id: 'tenant-doc-a', tenant_id: 'tenant-a' }],
        }
      }

      return { docs: [] }
    }

    await expect(
      createAccess?.({
        req,
        data: {
          key: 'tenant-owner-id-backed-role',
          tenant: 'tenant-doc-a',
          is_system_template: false,
          rank: 1,
        },
      } as never),
    ).resolves.toBe(true)
  })
})

describe('Payload permissions snapshot', () => {
  it('gives system_owner admin access and roles collection permissions in the actual permissions object', async () => {
    const usersCollection = createTenantCollection(Users)
    const permissionsCollection = createTenantCollection(Permissions)
    const rolesCollection = createTenantCollection(Roles)

    const payload = {
      collections: {
        [usersCollection.slug]: {
          config: usersCollection,
        },
        [permissionsCollection.slug]: {
          config: permissionsCollection,
        },
        [rolesCollection.slug]: {
          config: rolesCollection,
        },
      },
      config: {
        admin: {
          user: usersCollection.slug,
        },
        collections: [usersCollection, permissionsCollection, rolesCollection],
        globals: [],
      },
      find: async () => ({ docs: [] }),
      findByID: async () => null,
      findGlobal: async () => null,
    }

    const req = {
      user: {
        id: 1,
        collection: 'users',
        global_roles: ['system_owner'],
        account_type: 'system',
        account_status: 'active',
      },
      payload,
    }

    const permissions = await getAccessResults({
      req: req as never,
    })

    expect(permissions.canAccessAdmin).toBe(true)
    expect(permissions.collections?.roles).toMatchObject({
      create: true,
      delete: true,
      read: true,
      update: true,
    })
  })

  it('gives tenant_owner create permission in the actual permissions object for admin-ui button rendering', async () => {
    const usersCollection = createTenantCollection(Users)
    const permissionsCollection = createTenantCollection(Permissions)
    const rolesCollection = createTenantCollection(Roles)

    const payload = {
      collections: {
        [usersCollection.slug]: {
          config: usersCollection,
        },
        [permissionsCollection.slug]: {
          config: permissionsCollection,
        },
        [rolesCollection.slug]: {
          config: rolesCollection,
        },
      },
      config: {
        admin: {
          user: usersCollection.slug,
        },
        collections: [usersCollection, permissionsCollection, rolesCollection],
        globals: [],
      },
      find: async ({
        collection,
        where,
      }: {
        collection: string
        where?: { id?: { equals?: number | string } }
      }) => {
        if (collection === 'access_grants') {
          return {
            docs: [
              {
                tenant: {
                  id: 'tenant-doc-a',
                  tenant_id: 'tenant-a',
                },
                role: 9,
                status: 'active',
              },
            ],
          }
        }

        if (collection === 'roles' && where?.id?.equals === 9) {
          return {
            docs: [
              {
                id: 9,
                key: 'tenant_owner',
                scope_type: 'tenant',
                authority_level: 'owner',
                rank: 1,
                permissions: [
                  { key: 'roles.read' },
                  { key: 'roles.create' },
                  { key: 'roles.update' },
                ],
              },
            ],
          }
        }

        if (collection === 'tenants') {
          return {
            docs: [{ id: 'tenant-doc-a', tenant_id: 'tenant-a' }],
          }
        }

        return { docs: [] }
      },
      findByID: async () => null,
      findGlobal: async () => null,
    }

    const req = {
      user: {
        id: 12,
        collection: 'users',
        global_roles: [],
        account_type: 'staff',
        account_status: 'active',
      },
      payload,
    }

    const permissions = await getAccessResults({
      req: req as never,
    })

    expect(permissions.canAccessAdmin).toBe(true)
    expect(permissions.collections?.roles).toMatchObject({
      create: true,
    })
  })
})
