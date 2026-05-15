import { getAccessResults } from 'payload'
import { describe, expect, it } from 'vitest'

import { Permissions } from '@/collections/System/Permissions'
import { Roles } from '@/collections/System/Roles'
import { Tenants } from '@/collections/System/Tenants'
import { Stores } from '@/collections/Stores/Stores'
import { Users } from '@/collections/Collections'
import { createTenantCollection } from '@/collections/shared'
import { AccessGrants } from './index'

const beforeValidate = AccessGrants.hooks?.beforeValidate?.[0]
const roleField = AccessGrants.fields?.find(
  (field) => 'name' in field && field.name === 'role',
) as
  | {
      filterOptions?: (args: { req: unknown }) => Promise<unknown>
    }
  | undefined
const tenantField = AccessGrants.fields?.find(
  (field) => 'name' in field && field.name === 'tenant',
) as
  | {
      filterOptions?: (args: { req: unknown }) => Promise<unknown>
    }
  | undefined
const storeField = AccessGrants.fields?.find(
  (field) => 'name' in field && field.name === 'store',
) as
  | {
      filterOptions?: (args: { req: unknown }) => Promise<unknown>
    }
  | undefined

describe('AccessGrants validation', () => {
  it('blocks duplicate grants', async () => {
    await expect(
      beforeValidate?.({
        data: {
          tenant: {
            id: 'tenant-doc-a',
            tenant_id: 'tenant-a',
          },
          user: 'user-2',
          role: 'tenant_viewer',
        },
        req: {
          user: {
            id: 'owner-1',
            tenant_id: 'tenant-a',
          },
          payload: {
            find: async ({ collection }: { collection: string }) => {
              if (collection === 'staff-profiles') {
                return {
                  docs: [{ id: 'staff-profile-1', approval: 'approved' }],
                }
              }

              if (collection === 'access_grants') {
                return {
                  docs: [
                    {
                      tenant: {
                        id: 'tenant-doc-a',
                        tenant_id: 'tenant-a',
                      },
                      role: 'tenant_owner',
                      status: 'active',
                    },
                  ],
                }
              }

              return {
                docs: [{ id: 'existing-grant' }],
              }
            },
          },
        },
      } as never),
    ).rejects.toThrow('동일한 user/tenant/role/store grant가 이미 존재합니다.')
  })

  it('prevents tenant_admin from assigning owner roles', async () => {
    await expect(
      beforeValidate?.({
        data: {
          tenant: {
            id: 'tenant-doc-a',
            tenant_id: 'tenant-a',
          },
          user: 'user-2',
          role: 'store_owner',
          store: 'store-1',
        },
        req: {
          user: {
            id: 'admin-1',
            tenant_id: 'tenant-a',
          },
          payload: {
            find: async ({ collection }: { collection: string }) => {
              if (collection === 'staff-profiles') {
                return {
                  docs: [{ id: 'staff-profile-1', approval: 'approved' }],
                }
              }

              if (collection === 'access_grants') {
                return {
                  docs: [
                    {
                      tenant: {
                        id: 'tenant-doc-a',
                        tenant_id: 'tenant-a',
                      },
                      role: 'tenant_admin',
                      status: 'active',
                    },
                  ],
                }
              }

              return { docs: [] }
            },
          },
        },
      } as never),
    ).rejects.toThrow('자기보다 높거나 같은 수준의 권한은 부여할 수 없습니다.')
  })

  it('allows rank-1 tenant owner to assign another owner-level role inside the same tenant', async () => {
    await expect(
      beforeValidate?.({
        data: {
          tenant: {
            id: 'tenant-doc-a',
            tenant_id: 'tenant-a',
          },
          user: 'user-2',
          role: 'store_owner',
          store: 'store-1',
        },
        req: {
          user: {
            id: 'owner-1',
            tenant_id: 'tenant-a',
          },
          payload: {
            find: async ({
              collection,
              where,
            }: {
              collection: string
              where?: { and?: Array<{ role?: { equals?: string } }> }
            }) => {
              if (collection === 'staff-profiles') {
                return {
                  docs: [{ id: 'staff-profile-1', approval: 'approved' }],
                }
              }

              if (collection === 'access_grants') {
                const duplicateRole = where?.and?.find((clause) => clause.role)?.role?.equals
                if (duplicateRole === 'store_owner') {
                  return { docs: [] }
                }

                return {
                  docs: [
                    {
                      tenant: {
                        id: 'tenant-doc-a',
                        tenant_id: 'tenant-a',
                      },
                      role: 'tenant_owner',
                      status: 'active',
                    },
                  ],
                }
              }

              return { docs: [] }
            },
          },
        },
      } as never),
    ).resolves.toMatchObject({
      role: 'store_owner',
      store: 'store-1',
      user: 'user-2',
    })
  })

  it('allows store_admin to assign lower store roles only inside the same store', async () => {
    await expect(
      beforeValidate?.({
        data: {
          tenant: {
            id: 'tenant-doc-a',
            tenant_id: 'tenant-a',
          },
          user: 'user-2',
          role: 'store_manager',
          store: 'store-1',
        },
        req: {
          user: {
            id: 'store-admin-1',
            tenant_id: 'tenant-a',
          },
          payload: {
            find: async ({
              collection,
              where,
            }: {
              collection: string
              where?: { and?: Array<{ role?: { equals?: string } }> }
            }) => {
              if (collection === 'staff-profiles') {
                return {
                  docs: [{ id: 'staff-profile-1', approval: 'approved' }],
                }
              }

              if (collection === 'access_grants') {
                const duplicateRole = where?.and?.find((clause) => clause.role)?.role?.equals
                if (duplicateRole === 'store_manager') {
                  return { docs: [] }
                }

                return {
                  docs: [
                    {
                      tenant: {
                        id: 'tenant-doc-a',
                        tenant_id: 'tenant-a',
                      },
                      role: 'store_admin',
                      status: 'active',
                      store: 'store-1',
                    },
                  ],
                }
              }

              return { docs: [] }
            },
          },
        },
      } as never),
    ).resolves.toMatchObject({
      tenant: {
        id: 'tenant-doc-a',
        tenant_id: 'tenant-a',
      },
      role: 'store_manager',
      store: 'store-1',
      user: 'user-2',
    })
  })

  it('limits role relationship options to system templates and same-tenant roles', async () => {
    await expect(
      roleField?.filterOptions?.({
        req: {
          user: {
            id: 'owner-1',
            tenant_id: 'tenant-a',
          },
          payload: {
            find: async ({ collection }: { collection: string }) => {
              if (collection === 'staff-profiles') {
                return {
                  docs: [{ id: 'staff-profile-1', approval: 'approved' }],
                }
              }

              if (collection === 'access_grants') {
                return {
                  docs: [
                    {
                      tenant: {
                        id: 'tenant-doc-a',
                        tenant_id: 'tenant-a',
                      },
                      role: 'tenant_owner',
                      status: 'active',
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
          },
        },
      } as never),
    ).resolves.toEqual({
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

  it('limits tenant and store relationship options with lightweight grant filters', async () => {
    const req = {
      user: {
        id: 'owner-1',
        tenant_id: 'tenant-a',
      },
      payload: {
        find: async ({ collection }: { collection: string }) => {
          if (collection === 'staff-profiles') {
            return {
              docs: [{ id: 'staff-profile-1', approval: 'approved' }],
            }
          }

          if (collection === 'access_grants') {
            return {
              docs: [
                {
                  tenant: {
                    id: 'tenant-doc-a',
                    tenant_id: 'tenant-a',
                  },
                  role: 'tenant_owner',
                  status: 'active',
                },
              ],
            }
          }

          if (collection === 'tenants') {
            return {
              docs: [{ id: 'tenant-doc-a', tenant_id: 'tenant-a' }],
            }
          }

          if (collection === 'stores') {
            return {
              docs: [{ id: 'store-1' }, { id: 'store-2' }],
            }
          }

          return { docs: [] }
        },
      },
    }

    await expect(
      tenantField?.filterOptions?.({
        req,
      } as never),
    ).resolves.toEqual({
      id: {
        in: ['tenant-doc-a'],
      },
    })

    await expect(
      storeField?.filterOptions?.({
        req,
      } as never),
    ).resolves.toEqual({
      id: {
        in: ['store-1', 'store-2'],
      },
    })
  })

  it('prevents store_admin from assigning equal store roles', async () => {
    await expect(
      beforeValidate?.({
        data: {
          tenant: {
            id: 'tenant-doc-a',
            tenant_id: 'tenant-a',
          },
          user: 'user-2',
          role: 'store_admin',
          store: 'store-1',
        },
        req: {
          user: {
            id: 'store-admin-1',
            tenant_id: 'tenant-a',
          },
          payload: {
            find: async ({
              collection,
              where,
            }: {
              collection: string
              where?: { and?: Array<{ role?: { equals?: string } }> }
            }) => {
              if (collection === 'staff-profiles') {
                return {
                  docs: [{ id: 'staff-profile-1', approval: 'approved' }],
                }
              }

              if (collection === 'access_grants') {
                const duplicateRole = where?.and?.find((clause) => clause.role)?.role?.equals
                if (duplicateRole === 'store_admin') {
                  return { docs: [] }
                }

                return {
                  docs: [
                    {
                      tenant: {
                        id: 'tenant-doc-a',
                        tenant_id: 'tenant-a',
                      },
                      role: 'store_admin',
                      status: 'active',
                      store: 'store-1',
                    },
                  ],
                }
              }

              return { docs: [] }
            },
          },
        },
      } as never),
    ).rejects.toThrow('자기보다 높거나 같은 수준의 권한은 부여할 수 없습니다.')
  })

  it('prevents assigning a tenant custom role to a different tenant grant', async () => {
    await expect(
      beforeValidate?.({
        data: {
          tenant: {
            id: 'tenant-doc-a',
            tenant_id: 'tenant-a',
          },
          user: 'user-2',
          role: {
            id: 'tenant-custom-role',
          },
        },
        req: {
          user: {
            id: 'owner-1',
            tenant_id: 'tenant-a',
            global_roles: ['system_admin'],
          },
          payload: {
            find: async ({ collection }: { collection: string }) => {
              if (collection === 'staff-profiles') {
                return {
                  docs: [{ id: 'staff-profile-1', approval: 'approved' }],
                }
              }

              if (collection === 'roles') {
                return {
                  docs: [
                    {
                      id: 'tenant-custom-role',
                      scope_type: 'tenant',
                      authority_level: 'manager',
                      rank: 3,
                      is_system_template: false,
                      tenant: {
                        id: 'tenant-doc-b',
                        tenant_id: 'tenant-b',
                      },
                    },
                  ],
                }
              }

              return { docs: [] }
            },
          },
        },
      } as never),
    ).rejects.toThrow('선택한 role은 해당 tenant에 속하지 않습니다.')
  })

  it('blocks grants when the linked staff profile is not approved', async () => {
    await expect(
      beforeValidate?.({
        data: {
          tenant: {
            id: 'tenant-doc-a',
            tenant_id: 'tenant-a',
          },
          user: 'user-2',
          role: 'tenant_viewer',
        },
        req: {
          user: {
            id: 'owner-1',
            tenant_id: 'tenant-a',
          },
          payload: {
            find: async ({ collection }: { collection: string }) => {
              if (collection === 'staff-profiles') {
                return {
                  docs: [{ id: 'staff-profile-1', approval: 'pending' }],
                }
              }

              if (collection === 'access_grants') {
                return {
                  docs: [
                    {
                      tenant: {
                        id: 'tenant-doc-a',
                        tenant_id: 'tenant-a',
                      },
                      role: 'tenant_owner',
                      status: 'active',
                    },
                  ],
                }
              }

              return { docs: [] }
            },
          },
        },
      } as never),
    ).rejects.toThrow(
      '승인 완료된 staff profile이 없는 사용자에게는 권한을 부여할 수 없습니다.',
    )
  })
})

describe('Payload permissions snapshot', () => {
  it('gives tenant-owner style staff create permission for access grants in admin-ui generic checks', async () => {
    const usersCollection = createTenantCollection(Users)
    const permissionsCollection = createTenantCollection(Permissions)
    const accessGrantsCollection = createTenantCollection(AccessGrants)
    const rolesCollection = createTenantCollection(Roles)
    const tenantsCollection = createTenantCollection(Tenants)
    const storesCollection = createTenantCollection(Stores)

    const payload = {
      collections: {
        [usersCollection.slug]: {
          config: usersCollection,
        },
        [permissionsCollection.slug]: {
          config: permissionsCollection,
        },
        [accessGrantsCollection.slug]: {
          config: accessGrantsCollection,
        },
        [rolesCollection.slug]: {
          config: rolesCollection,
        },
        [tenantsCollection.slug]: {
          config: tenantsCollection,
        },
        [storesCollection.slug]: {
          config: storesCollection,
        },
      },
      config: {
        admin: {
          user: usersCollection.slug,
        },
        collections: [
          usersCollection,
          permissionsCollection,
          rolesCollection,
          tenantsCollection,
          storesCollection,
          accessGrantsCollection,
        ],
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
                  { key: 'roles.admin_ui_access' },
                  { key: 'access_grants.read' },
                  { key: 'access_grants.admin_ui_access' },
                  { key: 'access_grants.create' },
                  { key: 'access_grants.update' },
                  { key: 'stores.read' },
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
    expect(permissions.collections?.access_grants).toMatchObject({
      create: true,
      read: {
        permission: true,
      },
    })
    expect(permissions.collections?.roles?.read).not.toBe(false)
    expect(permissions.collections?.tenants?.read).not.toBe(false)
    expect(permissions.collections?.stores?.read).not.toBe(false)
    expect(permissions.collections?.users?.read).not.toBe(false)
  })

  it('treats empty create-page draft data as a generic create check', async () => {
    const usersCollection = createTenantCollection(Users)
    const permissionsCollection = createTenantCollection(Permissions)
    const accessGrantsCollection = createTenantCollection(AccessGrants)

    const payload = {
      collections: {
        [usersCollection.slug]: {
          config: usersCollection,
        },
        [permissionsCollection.slug]: {
          config: permissionsCollection,
        },
        [accessGrantsCollection.slug]: {
          config: accessGrantsCollection,
        },
      },
      config: {
        admin: {
          user: usersCollection.slug,
        },
        collections: [usersCollection, permissionsCollection, accessGrantsCollection],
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
                permissions: [{ key: 'access_grants.create' }],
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

    const collection = createTenantCollection(AccessGrants)

    await expect(
      collection.access?.create?.({
        req: {
          user: {
            id: 12,
            collection: 'users',
            global_roles: [],
            account_type: 'staff',
            account_status: 'active',
          },
          payload,
          url: 'http://localhost:8000/admin/collections/access_grants/create',
        },
        data: {},
      } as never),
    ).resolves.toBe(true)
  })
})
