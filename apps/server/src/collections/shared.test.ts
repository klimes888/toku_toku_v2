import { describe, expect, it, vi } from 'vitest'
import type { Access } from 'payload'

import { syncTenantField } from '@/access/tenant-access'

import {
  collectionPolicyRegistry,
  composeAccess,
  createTenantCollection,
  getCollectionPolicy,
  isPublicReadCandidate,
  isSensitiveCollection,
  registeredCollectionSlugs,
  shouldApplyTenantWrapper,
} from './shared'

type TenantFieldWithHooks = {
  hooks?: {
    beforeValidate?: unknown[]
  }
}

describe('composeAccess', () => {
  it('returns true when both base and extra are missing', async () => {
    const access = composeAccess()

    await expect(access({} as never)).resolves.toBe(true)
  })

  it('returns false when base resolves to false', async () => {
    const access = composeAccess(
      vi.fn(async () => false) as Access,
      vi.fn(async () => true) as Access,
    )

    await expect(access({} as never)).resolves.toBe(false)
  })

  it('returns false when extra resolves to false', async () => {
    const access = composeAccess(
      vi.fn(async () => true) as Access,
      vi.fn(async () => false) as Access,
    )

    await expect(access({} as never)).resolves.toBe(false)
  })

  it('returns an and-clause when both base and extra resolve to objects', async () => {
    const base = { tenant_id: { equals: 'tenant-a' } }
    const extra = { status: { equals: 'published' } }
    const access = composeAccess(
      vi.fn(async () => base) as Access,
      vi.fn(async () => extra) as Access,
    )

    await expect(access({} as never)).resolves.toEqual({
      and: [base, extra],
    })
  })

  it('preserves base object when extra resolves to true', async () => {
    const base = { tenant_id: { equals: 'tenant-a' } }
    const access = composeAccess(
      vi.fn(async () => base) as Access,
      vi.fn(async () => true) as Access,
    )

    await expect(access({} as never)).resolves.toEqual(base)
  })

  it('preserves extra object when base resolves to true', async () => {
    const extra = { status: { equals: 'published' } }
    const access = composeAccess(
      vi.fn(async () => true) as Access,
      vi.fn(async () => extra) as Access,
    )

    await expect(access({} as never)).resolves.toEqual(extra)
  })
})

describe('createTenantCollection', () => {
  it('includes an explicit policy entry for every registered collection slug', () => {
    expect(Object.keys(collectionPolicyRegistry).sort()).toEqual(
      [...registeredCollectionSlugs].sort(),
    )
  })

  it('uses tenant-scoped wrapper application as the safe default for unknown slugs', () => {
    expect(getCollectionPolicy('unknown-slug')).toEqual({
      scope: 'tenant',
      tenantWrapper: 'apply',
      publicReadIntent: 'none',
      sensitivity: 'internal',
      permissionPolicy: 'required',
      fieldRestriction: 'none',
      notes: ['Unregistered collection policy. Review required before adding enforcement.'],
    })
    expect(shouldApplyTenantWrapper('unknown-slug')).toBe(true)
  })

  it('exposes explicit policy metadata for registered collections', () => {
    expect(getCollectionPolicy('stores')).toMatchObject({
      scope: 'tenant',
      tenantWrapper: 'apply',
      publicReadIntent: 'expected',
      sensitivity: 'public',
    })
    expect(getCollectionPolicy('feature_stores')).toMatchObject({
      scope: 'tenant',
      tenantWrapper: 'exclude',
      sensitivity: 'sensitive',
      fieldRestriction: 'required',
    })
    expect(collectionPolicyRegistry).toMatchObject({
      genres: {
        scope: 'shared',
        tenantWrapper: 'exclude',
        exclusionReason: 'shared-master-data',
      },
      profiles: {
        scope: 'shared',
        tenantWrapper: 'exclude',
        exclusionReason: 'global-user-data',
      },
      seats: {
        scope: 'tenant',
        tenantWrapper: 'exclude',
        exclusionReason: 'relation-derived-scope',
      },
      categories: {
        scope: 'shared',
        tenantWrapper: 'exclude',
        exclusionReason: 'shared-master-data',
      },
      payments: {
        scope: 'tenant',
        tenantWrapper: 'exclude',
        exclusionReason: 'relation-derived-scope',
      },
    })
    expect(shouldApplyTenantWrapper('profiles')).toBe(false)
    expect(shouldApplyTenantWrapper('stores')).toBe(true)
  })

  it('returns public read and sensitivity hints that match current policy direction', () => {
    expect(isPublicReadCandidate('stores')).toBe(true)
    expect(isPublicReadCandidate('feature_stores')).toBe(false)
    expect(isSensitiveCollection('access_grants')).toBe(true)
    expect(isSensitiveCollection('users')).toBe(true)
    expect(isSensitiveCollection('profiles')).toBe(true)
    expect(isSensitiveCollection('menus')).toBe(false)
  })

  it('does not inject tenant_id for tenant-wrapper excluded slugs and preserves guest-readable behavior', async () => {
    const read = vi.fn(() => true)
    const collection = createTenantCollection({
      slug: 'genres',
      access: {
        read,
      },
      fields: [
        {
          name: 'nickname',
          type: 'text',
        },
      ],
    } as never)

    expect(
      collection.fields.some(
        (field) => 'name' in field && field.name === 'tenant_id',
      ),
    ).toBe(false)
    await expect(collection.access?.read?.({ req: {} } as never)).resolves.toBe(true)
  })

  it('respects explicit tenantWrapper exclude overrides even for normally wrapped slugs', () => {
    const collection = createTenantCollection({
      slug: 'location-categories',
      tenantWrapper: 'exclude',
      fields: [
        {
          name: 'title',
          type: 'text',
        },
      ],
    } as never)

    expect(
      collection.fields.some(
        (field) => 'name' in field && field.name === 'tenant_id',
      ),
    ).toBe(false)
  })

  it('injects tenant_id for tenant-wrapped slugs that do not define it', () => {
    const collection = createTenantCollection({
      slug: 'stores',
      fields: [
        {
          name: 'title',
          type: 'text',
        },
      ],
    } as never)

    expect(collection.fields[0]).toMatchObject({
      name: 'tenant_id',
      required: true,
      type: 'text',
    })
  })

  it('ensures syncTenantField is present when tenant_id already exists', () => {
    const existingHook = vi.fn()
    const collection = createTenantCollection({
      slug: 'stores',
      fields: [
        {
          name: 'tenant_id',
          type: 'text',
          hooks: {
            beforeValidate: [existingHook],
          },
        },
      ],
    } as never)

    const tenantField = collection.fields.find(
      (field) => 'name' in field && field.name === 'tenant_id',
    )

    expect(tenantField).toBeDefined()
    expect((tenantField as TenantFieldWithHooks).hooks?.beforeValidate).toEqual([
      existingHook,
      syncTenantField,
    ])
  })

  it('does not duplicate syncTenantField when it already exists', () => {
    const collection = createTenantCollection({
      slug: 'stores',
      fields: [
        {
          name: 'tenant_id',
          type: 'text',
          hooks: {
            beforeValidate: [syncTenantField],
          },
        },
      ],
    } as never)

    const tenantField = collection.fields.find(
      (field) => 'name' in field && field.name === 'tenant_id',
    )

    expect((tenantField as TenantFieldWithHooks).hooks?.beforeValidate).toEqual([
      syncTenantField,
    ])
  })

  it('requires guest tenant context for expected public collections', async () => {
    const collection = createTenantCollection({
      slug: 'stores',
      access: {
        read: () => true,
      },
      fields: [],
    } as never)

    await expect(collection.access?.read?.({ req: {} } as never)).resolves.toBe(false)
    await expect(
      collection.access?.read?.({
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

  it('keeps authenticated tenant scope on public collections and prefers it over public tenant context', async () => {
    const collection = createTenantCollection({
      slug: 'stores',
      access: {
        read: () => true,
      },
      fields: [],
    } as never)

    await expect(
      collection.access?.read?.({
        req: {
          user: {
            id: 'user-1',
            tenant_id: 'tenant-a',
          },
          headers: {
            'x-tenant-id': 'tenant-public',
          },
        },
      } as never),
    ).resolves.toEqual({
      tenant_id: {
        equals: 'tenant-a',
      },
    })
  })

  it('applies guest tenant scope to other expected public collections', async () => {
    const collection = createTenantCollection({
      slug: 'menus',
      fields: [],
    } as never)

    await expect(
      collection.access?.read?.({
        req: {
          query: {
            tenant_id: 'tenant-menu',
          },
          payload: {
            find: async ({ collection }: { collection?: string }) => ({
              docs:
                collection === 'stores'
                  ? [{ id: 'store-1', tenant_id: 'tenant-menu' }]
                  : [],
            }),
          },
        },
      } as never),
    ).resolves.toEqual({
      store: {
        in: ['store-1'],
      },
    })
  })

  it('keeps guest read blocked for sensitive tenant-wrapped collections and requires scoped grants for authenticated users', async () => {
    const collection = createTenantCollection({
      slug: 'feature_stores',
      access: {
        read: () => true,
      },
      fields: [],
    } as never)

    await expect(collection.access?.read?.({ req: {} } as never)).resolves.toBe(false)
    await expect(
      collection.access?.read?.({
        req: {
          user: {
            id: 'user-1',
            tenant_id: 'tenant-a',
          },
          payload: {
            find: async ({ collection }: { collection?: string }) => ({
              docs: collection === 'stores' ? [] : [],
            }),
          },
        },
      } as never),
    ).resolves.toBe(false)
    await expect(
      collection.access?.read?.({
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
              where?: { tenant_id?: { in?: string[] } }
            }) => {
              if (collection === 'stores') {
                const tenantIds = where?.tenant_id?.in ?? []
                return {
                  docs: tenantIds.includes('tenant-a')
                    ? [{ id: 'store-1', tenant_id: 'tenant-a' }]
                    : [],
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
        },
      } as never),
    ).resolves.toEqual({
      store: {
        in: ['store-1'],
      },
    })
  })

  it('keeps explicit create denial after composition', async () => {
    const collection = createTenantCollection({
      slug: 'stores',
      access: {
        create: () => false,
      },
      fields: [],
    } as never)

    await expect(
      collection.access?.create?.({
        req: {
          user: {
            tenant_id: 'tenant-a',
          },
        },
      } as never),
    ).resolves.toBe(false)
  })

  it('currently gives bootstrap and non-bootstrap collections the same create result when no extra collection policy override changes create access', async () => {
    const normal = createTenantCollection({
      slug: 'reviews',
      fields: [],
    } as never)
    const bootstrap = createTenantCollection({
      slug: 'reviews',
      bootstrap: true,
      fields: [],
    } as never)

    const args = {
      req: {
        user: {
          tenant_id: 'tenant-a',
        },
      },
    } as never

    await expect(normal.access?.create?.(args)).resolves.toBe(
      await bootstrap.access?.create?.(args),
    )
  })

  it('applies self-scoped protection to profiles through the final policy wrapper stage', async () => {
    const collection = createTenantCollection({
      slug: 'profiles',
      access: {
        read: () => true,
        update: () => true,
      },
      fields: [],
    } as never)

    await expect(collection.access?.read?.({ req: {} } as never)).resolves.toBe(false)
    await expect(
      collection.access?.read?.({
        req: {
          user: {
            id: 'user-1',
          },
        },
      } as never),
    ).resolves.toEqual({
      user: {
        equals: 'user-1',
      },
    })
    await expect(
      collection.access?.update?.({
        req: {
          user: {
            id: 'user-1',
          },
        },
      } as never),
    ).resolves.toEqual({
      user: {
        equals: 'user-1',
      },
    })
  })
})
