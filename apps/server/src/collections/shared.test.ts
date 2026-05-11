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
      tenantWrapper: 'apply',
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
        scope: 'shared',
        tenantWrapper: 'exclude',
        exclusionReason: 'shared-relational-data',
      },
      categories: {
        scope: 'shared',
        tenantWrapper: 'exclude',
        exclusionReason: 'shared-master-data',
      },
      payments: {
        scope: 'shared',
        tenantWrapper: 'exclude',
        exclusionReason: 'shared-relational-data',
      },
    })
    expect(shouldApplyTenantWrapper('profiles')).toBe(false)
    expect(shouldApplyTenantWrapper('stores')).toBe(true)
  })

  it('returns public read and sensitivity hints without enforcing them', () => {
    expect(isPublicReadCandidate('stores')).toBe(true)
    expect(isPublicReadCandidate('feature_stores')).toBe(false)
    expect(isSensitiveCollection('users')).toBe(true)
    expect(isSensitiveCollection('profiles')).toBe(true)
    expect(isSensitiveCollection('menus')).toBe(false)
  })

  it('does not inject tenant_id or wrap access for tenant-wrapper excluded slugs', () => {
    const read = vi.fn(() => true)
    const collection = createTenantCollection({
      slug: 'profiles',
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
    expect(collection.access?.read).toBe(read)
    expect(collection.access?.read?.({ req: {} } as never)).toBe(true)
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
      slug: 'feature_stores',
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
      slug: 'feature_stores',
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

  it('composes read access with tenant access and currently blocks guests', async () => {
    const collection = createTenantCollection({
      slug: 'stores',
      access: {
        read: () => true,
      },
      fields: [],
    } as never)

    await expect(collection.access?.read?.({ req: {} } as never)).resolves.toBe(false)
  })

  it('preserves tenant filter for read:true when a tenant user exists', async () => {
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
            tenant_id: 'tenant-a',
          },
        },
      } as never),
    ).resolves.toEqual({
      tenant_id: {
        equals: 'tenant-a',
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

  it('currently gives bootstrap and non-bootstrap collections the same create result', async () => {
    const normal = createTenantCollection({
      slug: 'stores',
      fields: [],
    } as never)
    const bootstrap = createTenantCollection({
      slug: 'users',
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

  it('keeps collection runtime behavior unchanged after passing through policy skeletons', async () => {
    const collection = createTenantCollection({
      slug: 'stores',
      access: {
        read: () => true,
        create: () => false,
      },
      fields: [],
    } as never)

    await expect(collection.access?.read?.({ req: {} } as never)).resolves.toBe(false)
    await expect(
      collection.access?.read?.({
        req: {
          user: {
            tenant_id: 'tenant-a',
          },
        },
      } as never),
    ).resolves.toEqual({
      tenant_id: {
        equals: 'tenant-a',
      },
    })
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
})
