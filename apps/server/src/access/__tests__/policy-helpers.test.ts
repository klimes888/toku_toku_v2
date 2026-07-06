import { describe, expect, it } from 'vitest'
import type { CollectionConfig } from 'payload'

import {
  getCollectionPolicySnapshot,
  getFieldRestrictionHelperStatus,
  getPermissionPolicyHelperStatus,
  getPublicReadHelperStatus,
  isFieldRestrictionCandidate,
  isPublicReadExpected,
  withCollectionPolicyAccess,
  withCollectionPolicySkeleton,
  withPermissionAccessSkeleton,
} from '../policy-helpers'

function createGrantReq(
  grants: unknown[],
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
      find: async ({ collection, where }: { collection?: string; where?: unknown }) => {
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

        return {
          docs: grants,
        }
      },
    },
  }
}

describe('policy helpers', () => {
  it('identifies public-read candidates and expected collections from policy metadata', () => {
    expect(getPublicReadHelperStatus('stores')).toEqual({
      intent: 'expected',
      isCandidate: true,
      isExpected: true,
      isPolicyEnabled: true,
    })
    expect(getPublicReadHelperStatus('menus')).toEqual({
      intent: 'expected',
      isCandidate: true,
      isExpected: true,
      isPolicyEnabled: true,
    })
    expect(getPublicReadHelperStatus('reviews')).toEqual({
      intent: 'expected',
      isCandidate: true,
      isExpected: true,
      isPolicyEnabled: true,
    })
    expect(getPublicReadHelperStatus('feature_stores')).toEqual({
      intent: 'none',
      isCandidate: false,
      isExpected: false,
      isPolicyEnabled: false,
    })
    expect(isPublicReadExpected('stores')).toBe(true)
    expect(isPublicReadExpected('feature_stores')).toBe(false)
  })

  it('marks expected public collections as actively opened by policy', () => {
    expect(getPublicReadHelperStatus('stores').isPolicyEnabled).toBe(true)
    expect(getPublicReadHelperStatus('menus').isPolicyEnabled).toBe(true)
    expect(getPublicReadHelperStatus('reviews').isPolicyEnabled).toBe(true)
    expect(getPublicReadHelperStatus('feature_stores').isPolicyEnabled).toBe(false)
  })

  it('reads permission-policy metadata without enforcing it', () => {
    expect(getPermissionPolicyHelperStatus('stores')).toEqual({
      need: 'required',
      requiresPolicy: true,
      isPolicyEnabled: false,
    })
    expect(getPermissionPolicyHelperStatus('ranking_segments')).toEqual({
      need: 'candidate',
      requiresPolicy: true,
      isPolicyEnabled: false,
    })
  })

  it('reads field-restriction metadata without adding field access rules', () => {
    expect(getFieldRestrictionHelperStatus('users')).toEqual({
      need: 'required',
      isCandidate: true,
      isRequired: true,
      isPolicyEnabled: false,
    })
    expect(getFieldRestrictionHelperStatus('feature_tags')).toEqual({
      need: 'candidate',
      isCandidate: true,
      isRequired: false,
      isPolicyEnabled: false,
    })
    expect(getFieldRestrictionHelperStatus('menus')).toEqual({
      need: 'none',
      isCandidate: false,
      isRequired: false,
      isPolicyEnabled: false,
    })
    expect(isFieldRestrictionCandidate('profiles')).toBe(true)
    expect(isFieldRestrictionCandidate('menus')).toBe(false)
  })

  it('exposes the same policy snapshot used by the collection registry', () => {
    expect(getCollectionPolicySnapshot('images')).toMatchObject({
      sensitivity: 'sensitive',
      fieldRestriction: 'required',
    })
  })

  it('keeps permission wrapper skeleton as a no-op', () => {
    const config = {
      slug: 'stores',
      access: {
        read: () => true,
      },
      fields: [],
    } as never

    expect(withPermissionAccessSkeleton(config)).toBe(config)
  })

  it('applies collection policy access for public and self-scoped collections', async () => {
    const publicCollection = withCollectionPolicyAccess({
      slug: 'stores',
      access: {
        read: async () => false,
      },
      fields: [],
    } as CollectionConfig)

    await expect(publicCollection.access?.read?.({ req: {} } as never)).resolves.toBe(
      false,
    )
    await expect(
      publicCollection.access?.read?.({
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

    const userCollection = withCollectionPolicySkeleton({
      slug: 'users',
      access: {},
      fields: [],
    } as CollectionConfig)

    await expect(userCollection.access?.read?.({ req: {} } as never)).resolves.toBe(
      false,
    )
    await expect(
      userCollection.access?.read?.({
        req: {
          user: {
            id: 'user-1',
          },
        },
      } as never),
    ).resolves.toEqual({
      id: {
        equals: 'user-1',
      },
    })

    await expect(
      userCollection.access?.read?.({
        req: {
          user: {
            id: 'user-1',
          },
          payload: {
            find: async ({ collection, where }: { collection: string; where?: unknown }) => {
              if (collection === 'access_grants') {
                if (
                  where &&
                  typeof where === 'object' &&
                  'and' in where
                ) {
                  return {
                    docs: [
                      {
                        tenant: {
                          id: 'tenant-doc-a',
                          tenant_id: 'tenant-a',
                        },
                        role: 'tenant_admin',
                        status: 'active',
                        user: 'user-1',
                      },
                    ],
                  }
                }

                return {
                  docs: [
                    {
                      user: 'user-1',
                    },
                    {
                      user: 'user-2',
                    },
                  ],
                }
              }

              if (collection === 'tenants') {
                return {
                  docs: [
                    {
                      id: 'tenant-doc-a',
                      tenant_id: 'tenant-a',
                    },
                  ],
                }
              }

              return { docs: [] }
            },
          },
        },
      } as never),
    ).resolves.toBe(true)

    await expect(
      userCollection.access?.create?.({
        req: {},
      } as never),
    ).resolves.toBe(false)

    await expect(
      userCollection.access?.create?.({
        req: {
          user: {
            id: 'user-1',
            global_roles: ['system_admin'],
          },
        },
      } as never),
    ).resolves.toBe(true)
  })

  it('allows system admin and operator on managed collections while blocking guests', async () => {
    const featureStoreCollection = withCollectionPolicyAccess({
      slug: 'feature_stores',
      access: {
        read: async () => false,
        update: async () => false,
      },
      fields: [],
    } as CollectionConfig)

    await expect(
      featureStoreCollection.access?.read?.({
        req: {},
      } as never),
    ).resolves.toBe(false)

    await expect(
      featureStoreCollection.access?.read?.({
        req: {
          user: {
            id: 'admin-1',
            global_roles: ['system_admin'],
          },
        },
      } as never),
    ).resolves.toBe(true)

    await expect(
      featureStoreCollection.access?.update?.({
        req: {
          user: {
            id: 'operator-1',
            global_roles: ['system_operator'],
          },
        },
      } as never),
    ).resolves.toBe(true)
  })

  it('allows tenant-scoped grants on internal collections without opening guest access', async () => {
    const featureStoreCollection = withCollectionPolicyAccess({
      slug: 'feature_stores',
      access: {},
      fields: [],
    } as CollectionConfig)

    await expect(
      featureStoreCollection.access?.read?.({
        req: createGrantReq([
          {
            tenant_id: 'tenant-a',
            role: 'tenant_admin',
            status: 'active',
          },
        ]),
      } as never),
    ).resolves.toEqual({
      store: {
        in: ['store-1'],
      },
    })

    await expect(
      featureStoreCollection.access?.read?.({
        req: createGrantReq([], {
          tenant_id: 'tenant-a',
        }),
      } as never),
    ).resolves.toBe(false)
  })

  it('allows store-scoped grants only for matching store resources', async () => {
    const menuCollection = withCollectionPolicyAccess({
      slug: 'menus',
      access: {},
      fields: [],
    } as CollectionConfig)

    await expect(
      menuCollection.access?.update?.({
        req: createGrantReq([
          {
            tenant_id: 'tenant-a',
            role: 'store_admin',
            status: 'active',
            store: 'store-1',
          },
        ]),
      } as never),
    ).resolves.toEqual({
      store: {
        in: ['store-1'],
      },
    })

    await expect(
      menuCollection.access?.delete?.({
        req: createGrantReq([
          {
            tenant_id: 'tenant-a',
            role: 'store_manager',
            status: 'active',
            store: 'store-1',
          },
        ]),
      } as never),
    ).resolves.toBe(false)
  })

  it('applies scoped access rules to access grants collection', async () => {
    const accessGrantCollection = withCollectionPolicyAccess({
      slug: 'access_grants',
      access: {},
      fields: [],
    } as CollectionConfig)

    await expect(
      accessGrantCollection.access?.read?.({
        req: createGrantReq([
          {
            tenant_id: 'tenant-a',
            role: 'tenant_admin',
            status: 'active',
          },
        ]),
      } as never),
    ).resolves.toEqual({
      or: [
        {
          user: {
            equals: 'user-1',
          },
        },
        {
          tenant: {
            in: ['tenant-a'],
          },
        },
      ],
    })

    await expect(
      accessGrantCollection.access?.create?.({
        req: createGrantReq([
          {
            tenant_id: 'tenant-a',
            role: 'tenant_owner',
            status: 'active',
          },
        ]),
        data: {
          tenant_id: 'tenant-a',
        },
      } as never),
    ).resolves.toBe(true)

    await expect(
      accessGrantCollection.access?.update?.({
        req: createGrantReq([
          {
            tenant_id: 'tenant-b',
            role: 'tenant_owner',
            status: 'active',
          },
        ]),
      } as never),
    ).resolves.toEqual({
      tenant: {
        in: ['tenant-b'],
      },
    })

    await expect(
      accessGrantCollection.access?.update?.({
        req: createGrantReq([
          {
            tenant_id: 'tenant-a',
            role: 'store_admin',
            status: 'active',
            store: 'store-1',
          },
        ]),
      } as never),
    ).resolves.toEqual({
      store: {
        in: ['store-1'],
      },
    })
  })

  it('allows grant managers to read all users for access grant assignment forms', async () => {
    const userCollection = withCollectionPolicyAccess({
      slug: 'users',
      access: {},
      fields: [],
    } as CollectionConfig)

    await expect(
      userCollection.access?.read?.({
        req: createGrantReq([
          {
            tenant_id: 'tenant-a',
            role: 'tenant_admin',
            status: 'active',
          },
        ]),
      } as never),
    ).resolves.toBe(true)
  })

  it('allows tenant and store scoped staff to read only their managed tenants', async () => {
    const tenantsCollection = withCollectionPolicyAccess({
      slug: 'tenants',
      access: {
        read: async () => false,
      },
      fields: [],
    } as CollectionConfig)

    await expect(
      tenantsCollection.access?.read?.({
        req: {
          user: {
            id: 'staff-1',
          },
          payload: {
            find: async ({
              collection,
              where,
            }: {
              collection: string
              where?: unknown
            }) => {
              if (collection === 'access_grants') {
                return {
                  docs: [
                    {
                      tenant: {
                        id: 10,
                        tenant_id: 'tenant-a',
                      },
                      role: 'tenant_admin',
                      status: 'active',
                    },
                  ],
                }
              }

              if (collection === 'tenants') {
                if (
                  where &&
                  typeof where === 'object' &&
                  'tenant_id' in where &&
                  where.tenant_id &&
                  typeof where.tenant_id === 'object' &&
                  'equals' in where.tenant_id &&
                  where.tenant_id.equals === 'tenant-a'
                ) {
                  return {
                    docs: [
                      {
                        id: 10,
                        tenant_id: 'tenant-a',
                      },
                    ],
                  }
                }

                return { docs: [] }
              }

              return { docs: [] }
            },
          },
        },
      } as never),
    ).resolves.toEqual({
      id: {
        in: [10],
      },
    })

    await expect(
      tenantsCollection.access?.read?.({
        req: {
          user: {
            id: 'staff-2',
          },
          payload: {
            find: async ({
              collection,
              where,
            }: {
              collection: string
              where?: unknown
            }) => {
              if (collection === 'access_grants') {
                return {
                  docs: [
                    {
                      tenant: {
                        id: 11,
                        tenant_id: 'tenant-b',
                      },
                      role: 'store_admin',
                      status: 'active',
                      store: 'store-1',
                    },
                  ],
                }
              }

              if (collection === 'tenants') {
                if (
                  where &&
                  typeof where === 'object' &&
                  'tenant_id' in where &&
                  where.tenant_id &&
                  typeof where.tenant_id === 'object' &&
                  'equals' in where.tenant_id &&
                  where.tenant_id.equals === 'tenant-b'
                ) {
                  return {
                    docs: [
                      {
                        id: 11,
                        tenant_id: 'tenant-b',
                      },
                    ],
                  }
                }

                return { docs: [] }
              }

              return { docs: [] }
            },
          },
        },
      } as never),
    ).resolves.toEqual({
      id: {
        in: [11],
      },
    })

    await expect(
      tenantsCollection.access?.read?.({
        req: {
          user: {
            id: 'staff-3',
          },
          payload: {
            find: async () => ({ docs: [] }),
          },
        },
      } as never),
    ).resolves.toBe(false)
  })

  it('allows grant managers to read stores needed for access grant assignment forms', async () => {
    const storesCollection = withCollectionPolicyAccess({
      slug: 'stores',
      access: {},
      fields: [],
    } as CollectionConfig)

    await expect(
      storesCollection.access?.read?.({
        req: createGrantReq([
          {
            tenant: {
              id: 10,
              tenant_id: 'tenant-a',
            },
            role: {
              key: 'custom-tenant-grant-manager',
              scope_type: 'tenant',
              rank: 2,
              status: 'active',
              permissions: [{ key: 'access_grants.create' }],
            },
            status: 'active',
          },
        ]),
      } as never),
    ).resolves.toEqual({
      or: [
        {
          tenant_id: {
            equals: 'tenant-a',
          },
        },
        {
          tenant_id: {
            in: ['tenant-a'],
          },
        },
      ],
    })

    await expect(
      storesCollection.access?.read?.({
        req: createGrantReq([
          {
            tenant: {
              id: 10,
              tenant_id: 'tenant-a',
            },
            role: {
              key: 'custom-store-grant-manager',
              scope_type: 'store',
              rank: 2,
              status: 'active',
              permissions: [{ key: 'access_grants.update' }],
            },
            status: 'active',
            store: 'store-1',
          },
        ]),
      } as never),
    ).resolves.toEqual({
      or: [
        {
          tenant_id: {
            equals: 'tenant-a',
          },
        },
        {
          or: [
            {
              tenant_id: {
                in: ['tenant-a'],
              },
            },
            {
              id: {
                in: ['store-1'],
              },
            },
          ],
        },
      ],
    })
  })

  it('keeps feature_tags target-aware for self users and store-scoped grants', async () => {
    const featureTagsCollection = withCollectionPolicyAccess({
      slug: 'feature_tags',
      access: {},
      fields: [],
    } as CollectionConfig)

    await expect(
      featureTagsCollection.access?.read?.({
        req: createGrantReq([], {
          tenant_id: 'tenant-a',
        }),
      } as never),
    ).resolves.toEqual({
      and: [
        {
          'target.relationTo': {
            equals: 'users',
          },
        },
        {
          'target.value': {
            equals: 'user-1',
          },
        },
      ],
    })

    await expect(
      featureTagsCollection.access?.update?.({
        req: createGrantReq([
          {
            tenant_id: 'tenant-a',
            role: 'store_admin',
            status: 'active',
            store: 'store-1',
          },
        ]),
      } as never),
    ).resolves.toEqual({
      or: [
        {
          and: [
            {
              'target.relationTo': {
                equals: 'stores',
              },
            },
            {
              'target.value': {
                equals: 'store-1',
              },
            },
          ],
        },
        {
          and: [
            {
              'target.relationTo': {
                equals: 'users',
              },
            },
            {
              'target.value': {
                equals: 'user-1',
              },
            },
          ],
        },
      ],
    })
  })

  it('keeps images target-aware for guest public reads and profile self access', async () => {
    const imagesCollection = withCollectionPolicyAccess({
      slug: 'images',
      access: {},
      fields: [],
    } as CollectionConfig)

    await expect(
      imagesCollection.access?.read?.({
        req: {
          headers: {
            'x-tenant-id': 'tenant-public',
          },
          payload: {
            find: async () => ({ docs: [] }),
          },
        },
      } as never),
    ).resolves.toEqual({
      and: [
        {
          tenant_id: {
            equals: 'tenant-public',
          },
        },
        {
          or: [
            { 'target.relationTo': { equals: 'stores' } },
            { 'target.relationTo': { equals: 'reviews' } },
            { 'target.relationTo': { equals: 'menus' } },
          ],
        },
      ],
    })

    await expect(
      imagesCollection.access?.update?.({
        req: {
          user: {
            id: 'user-1',
            tenant_id: 'tenant-a',
          },
          payload: {
            find: async ({ collection }: { collection: string }) => {
              if (collection === 'access_grants') {
                return { docs: [] }
              }

              if (collection === 'profiles') {
                return { docs: [{ id: 'profile-1' }] }
              }

              return { docs: [] }
            },
          },
        },
      } as never),
    ).resolves.toEqual({
      and: [
        {
          'target.relationTo': {
            equals: 'profiles',
          },
        },
        {
          'target.value': {
            equals: 'profile-1',
          },
        },
      ],
    })
  })

  it('treats payments and seats as scoped collections after reclassification', async () => {
    const paymentsCollection = withCollectionPolicyAccess({
      slug: 'payments',
      access: {},
      fields: [],
    } as CollectionConfig)
    const seatsCollection = withCollectionPolicyAccess({
      slug: 'seats',
      access: {},
      fields: [],
    } as CollectionConfig)

    await expect(
      paymentsCollection.access?.read?.({
        req: createGrantReq([
          {
            tenant_id: 'tenant-a',
            role: 'tenant_viewer',
            status: 'active',
          },
        ]),
      } as never),
    ).resolves.toEqual({
      store: {
        in: ['store-1'],
      },
    })

    await expect(
      seatsCollection.access?.update?.({
        req: createGrantReq([
          {
            tenant_id: 'tenant-a',
            role: 'store_admin',
            status: 'active',
            store: 'store-1',
          },
        ]),
      } as never),
    ).resolves.toEqual({
      store: {
        in: ['store-1'],
      },
    })
  })

  it('blocks suspended and restricted accounts appropriately', async () => {
    const profileCollection = withCollectionPolicyAccess({
      slug: 'profiles',
      access: {
        read: async () => true,
        update: async () => true,
      },
      fields: [],
    } as CollectionConfig)

    await expect(
      profileCollection.access?.read?.({
        req: {
          user: {
            id: 'user-1',
            account_status: 'suspended',
          },
        },
      } as never),
    ).resolves.toBe(false)

    await expect(
      profileCollection.access?.update?.({
        req: {
          user: {
            id: 'user-1',
            account_status: 'restricted',
          },
        },
      } as never),
    ).resolves.toBe(false)
  })

  it('allows system admin to read and update users/profiles beyond self scope', async () => {
    const userCollection = withCollectionPolicyAccess({
      slug: 'users',
      access: {},
      fields: [],
    } as CollectionConfig)
    const profileCollection = withCollectionPolicyAccess({
      slug: 'profiles',
      access: {},
      fields: [],
    } as CollectionConfig)

    await expect(
      userCollection.access?.read?.({
        req: {
          user: {
            id: 'admin-1',
            global_roles: ['system_admin'],
          },
        },
      } as never),
    ).resolves.toBe(true)

    await expect(
      profileCollection.access?.update?.({
        req: {
          user: {
            id: 'admin-1',
            global_roles: ['system_admin'],
          },
        },
      } as never),
    ).resolves.toBe(true)
  })

  it('scopes staff-profiles by tenant and primary store permissions', async () => {
    const staffProfilesCollection = withCollectionPolicyAccess({
      slug: 'staff-profiles',
      access: {},
      fields: [],
    } as CollectionConfig)
    const req = {
      user: {
        id: 'user-1',
        tenant_id: 'tenant-a',
      },
      payload: {
        find: async ({
          collection,
          where,
        }: {
          collection?: string
          where?: unknown
        }) => {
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
              docs: [{ id: 'store-1', tenant_id: 'tenant-a' }].filter((store) =>
                tenantIds.includes(store.tenant_id),
              ),
            }
          }

          if (collection === 'tenants') {
            return {
              docs: [{ id: 'tenant-doc-a', tenant_id: 'tenant-a' }],
            }
          }

          return {
            docs: [
              {
                tenant_id: 'tenant-a',
                role: 'tenant_viewer',
                status: 'active',
              },
            ],
          }
        },
      },
    }

    await expect(
      staffProfilesCollection.access?.read?.({
        req,
      } as never),
    ).resolves.toEqual({
      tenant: {
        in: ['tenant-doc-a'],
      },
    })

    await expect(
      staffProfilesCollection.access?.update?.({
        req: {
          user: {
            id: 'user-1',
            tenant_id: 'tenant-a',
          },
          payload: {
            find: async ({
              collection,
              where,
            }: {
              collection?: string
              where?: unknown
            }) => {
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
                  docs: [{ id: 'store-1', tenant_id: 'tenant-a' }].filter((store) =>
                    tenantIds.includes(store.tenant_id),
                  ),
                }
              }

              if (collection === 'tenants') {
                return {
                  docs: [{ id: 'tenant-doc-a', tenant_id: 'tenant-a' }],
                }
              }

              return {
                docs: [
                  {
                    tenant_id: 'tenant-a',
                    role: {
                      key: 'store_admin',
                      scope_type: 'store',
                      authority_level: 'admin',
                      rank: 2,
                      status: 'active',
                      permissions: [{ key: 'staff-profiles.update' }],
                    },
                    status: 'active',
                    store: 'store-1',
                  },
                ],
              }
            },
          },
        },
      } as never),
    ).resolves.toEqual({
      primary_store: {
        in: ['store-1'],
      },
    })

    await expect(
      staffProfilesCollection.access?.create?.({
        req: {
          user: {
            id: 'user-1',
            tenant_id: 'tenant-a',
          },
          payload: {
            find: async ({ collection }: { collection?: string }) => {
              if (collection === 'tenants') {
                return {
                  docs: [{ id: 'tenant-doc-a', tenant_id: 'tenant-a' }],
                }
              }

              return {
                docs: [
                  {
                    tenant_id: 'tenant-a',
                    role: 'tenant_admin',
                    status: 'active',
                  },
                ],
              }
            },
          },
        },
        data: {
          tenant: {
            id: 'tenant-doc-a',
            tenant_id: 'tenant-a',
          },
        },
      } as never),
    ).resolves.toBe(true)
  })
})
