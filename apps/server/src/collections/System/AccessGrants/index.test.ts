import { describe, expect, it } from 'vitest'

import { AccessGrants } from './index'

const beforeValidate = AccessGrants.hooks?.beforeValidate?.[0]

describe('AccessGrants validation', () => {
  it('blocks duplicate grants', async () => {
    await expect(
      beforeValidate?.({
        data: {
          tenant_id: 'tenant-a',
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
                      tenant_id: 'tenant-a',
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
          tenant_id: 'tenant-a',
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
                      tenant_id: 'tenant-a',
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
    ).rejects.toThrow('tenant_admin은 owner 권한을 부여할 수 없습니다.')
  })
})
