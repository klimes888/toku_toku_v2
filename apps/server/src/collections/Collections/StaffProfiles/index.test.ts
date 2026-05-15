import { describe, expect, it } from 'vitest'

import { getDefaultRoleDefinition } from '@/access/permission-catalog'
import { StaffProfiles } from './index'

const userField = StaffProfiles.fields.find(
  (field) => 'name' in field && field.name === 'user',
)
const tenantField = StaffProfiles.fields.find(
  (field) => 'name' in field && field.name === 'tenant',
) as
  | {
      filterOptions?: (args: { req: unknown }) => Promise<unknown>
    }
  | undefined
const primaryStoreField = StaffProfiles.fields.find(
  (field) => 'name' in field && field.name === 'primary_store',
) as
  | {
      filterOptions?: (args: { req: unknown }) => Promise<unknown>
    }
  | undefined

describe('StaffProfiles collection', () => {
  it('adds staff profile permissions to default tenant/store roles', () => {
    expect(getDefaultRoleDefinition('tenant_admin')?.permissions).toContain(
      'staff-profiles.create',
    )
    expect(getDefaultRoleDefinition('tenant_viewer')?.permissions).toContain(
      'staff-profiles.read',
    )
    expect(getDefaultRoleDefinition('store_admin')?.permissions).toContain(
      'staff-profiles.update',
    )
  })

  it('limits selectable users to staff and system accounts', () => {
    expect(userField).toMatchObject({
      filterOptions: {
        account_type: {
          in: ['staff', 'system'],
        },
      },
    })
  })

  it('limits tenant and primary store selectors to manageable scope', async () => {
    const req = {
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

          if (collection === 'tenants') {
            return {
              docs: [{ id: 'tenant-doc-a', tenant_id: 'tenant-a' }],
            }
          }

          if (collection === 'stores') {
            return {
              docs: [{ id: 'store-1', tenant_id: 'tenant-a' }],
            }
          }

          return { docs: [] }
        },
      },
    }

    await expect(
      tenantField?.filterOptions?.({ req } as never),
    ).resolves.toEqual({
      id: {
        in: ['tenant-doc-a'],
      },
    })

    await expect(
      primaryStoreField?.filterOptions?.({ req } as never),
    ).resolves.toEqual({
      id: {
        in: ['store-1'],
      },
    })
  })
})
