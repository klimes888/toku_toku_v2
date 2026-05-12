import { describe, expect, it, vi } from 'vitest'

import {
  canCreateFeatureTag,
  canCreateImage,
  getFeatureTagReadWhere,
  getFeatureTagWriteWhere,
  getImageReadWhere,
  getImageWriteWhere,
} from '../target-access'

function createPayloadFind(options?: {
  grants?: unknown[]
  profiles?: Array<{ id: string | number }>
  tenants?: Array<{ tenant_id: string }>
}) {
  return vi.fn(async ({ collection }: { collection: string }) => {
    if (collection === 'access_grants') {
      return { docs: options?.grants ?? [] }
    }

    if (collection === 'profiles') {
      return { docs: options?.profiles ?? [] }
    }

    if (collection === 'tenants') {
      return { docs: options?.tenants ?? [] }
    }

    return { docs: [] }
  })
}

describe('target-aware access helpers', () => {
  it('limits feature tag reads so tenant grants only cover store-target tags', async () => {
    const req = {
      user: {
        id: 'user-1',
        tenant_id: 'tenant-a',
      },
      payload: {
        find: createPayloadFind({
          grants: [
            {
              tenant_id: 'tenant-a',
              role: 'tenant_viewer',
              status: 'active',
            },
          ],
        }),
      },
    }

    await expect(getFeatureTagReadWhere(req)).resolves.toEqual({
      or: [
        {
          and: [
            {
              tenant_id: {
                in: ['tenant-a'],
              },
            },
            {
              'target.relationTo': {
                equals: 'stores',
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

  it('allows self access to user-target feature tags and self writes only for own target', async () => {
    const req = {
      user: {
        id: 'user-1',
        tenant_id: 'tenant-a',
      },
      payload: {
        find: createPayloadFind(),
      },
    }

    await expect(getFeatureTagWriteWhere(req)).resolves.toEqual({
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
      canCreateFeatureTag({
        req,
        data: {
          target: {
            relationTo: 'users',
            value: 'user-1',
          },
        },
      }),
    ).resolves.toBe(true)

    await expect(
      canCreateFeatureTag({
        req,
        data: {
          target: {
            relationTo: 'users',
            value: 'user-2',
          },
        },
      }),
    ).resolves.toBe(false)
  })

  it('allows guest public image reads only for public targets with tenant context', async () => {
    const req = {
      headers: {
        'x-tenant-id': 'tenant-public',
      },
      payload: {
        find: createPayloadFind(),
      },
    }

    await expect(getImageReadWhere(req)).resolves.toEqual({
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
  })

  it('allows self profile image access while keeping scoped image writes target-aware', async () => {
    const req = {
      user: {
        id: 'user-1',
        tenant_id: 'tenant-a',
      },
      payload: {
        find: createPayloadFind({
          profiles: [{ id: 'profile-1' }],
          grants: [
            {
              tenant_id: 'tenant-a',
              role: 'tenant_manager',
              status: 'active',
            },
          ],
        }),
      },
    }

    await expect(getImageWriteWhere(req)).resolves.toEqual({
      or: [
        {
          and: [
            {
              tenant_id: {
                in: ['tenant-a'],
              },
            },
            {
              or: [
                { 'target.relationTo': { equals: 'stores' } },
                { 'target.relationTo': { equals: 'reviews' } },
                { 'target.relationTo': { equals: 'menus' } },
                { 'target.relationTo': { equals: 'seats' } },
              ],
            },
          ],
        },
        {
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
        },
      ],
    })

    await expect(
      canCreateImage({
        req,
        data: {
          target: {
            relationTo: 'profiles',
            value: 'profile-1',
          },
        },
      }),
    ).resolves.toBe(true)
  })
})
