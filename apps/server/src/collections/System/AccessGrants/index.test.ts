import { describe, expect, it } from 'vitest'

import { AccessGrants } from './index'

const beforeValidate = AccessGrants.hooks?.beforeValidate?.[0]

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
})
