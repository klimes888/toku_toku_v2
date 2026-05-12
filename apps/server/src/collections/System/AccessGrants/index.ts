import {
  ACCESS_GRANT_STATUSES,
  getUserAccessGrants,
  SCOPED_ROLES,
} from '@/access/scoped-access'
import { isSystemAdmin } from '@/access/roles'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'
import type { CollectionBeforeValidateHook } from 'payload'

const ownerOnlyGrantRoles = new Set(['tenant_owner', 'store_owner'])

function normalizeStoreId(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') {
    return value
  }

  if (typeof value === 'object' && value !== null && 'id' in value) {
    const maybeId = (value as { id?: string | number | null }).id
    if (typeof maybeId === 'string' || typeof maybeId === 'number') {
      return maybeId
    }
  }

  return null
}

const validateAccessGrant: CollectionBeforeValidateHook = async ({
  data,
  originalDoc,
  req,
}) => {
  if (!data || typeof data !== 'object') {
    return data
  }

  const role = typeof data.role === 'string' ? data.role : null
  const tenantId = typeof data.tenant_id === 'string' ? data.tenant_id : null
  const storeId = normalizeStoreId(data.store)
  const userId = normalizeStoreId(data.user)

  if (!role || !tenantId || !userId) {
    return data
  }

  const isStoreRole = role.startsWith('store_')
  const isTenantRole = role.startsWith('tenant_')

  if (isStoreRole && !storeId) {
    throw new Error('store_* grant에는 store가 필요합니다.')
  }

  if (isTenantRole && storeId) {
    throw new Error('tenant_* grant에는 store를 지정할 수 없습니다.')
  }

  if (!isSystemAdmin(req)) {
    const requesterGrants = await getUserAccessGrants(req)
    const requesterRoles = requesterGrants
      .filter((grant) => grant.tenant_id === tenantId)
      .map((grant) => grant.role)

    const isTenantOwner = requesterRoles.includes('tenant_owner')
    const isTenantAdmin = requesterRoles.includes('tenant_admin')

    if (!isTenantOwner && !isTenantAdmin) {
      throw new Error('이 tenant의 접근 권한을 관리할 수 없습니다.')
    }

    if (!isTenantOwner && ownerOnlyGrantRoles.has(role)) {
      throw new Error('tenant_admin은 owner 권한을 부여할 수 없습니다.')
    }
  }

  if (typeof req.payload?.find === 'function') {
    const find = req.payload.find as (args: {
      collection: string
      where: unknown
      limit: number
      depth: number
      overrideAccess: boolean
      pagination: boolean
    }) => Promise<{ docs?: Array<{ id?: string | number | null }> }>

    const duplicateClauses: unknown[] = [
      {
        user: {
          equals: userId,
        },
      },
      {
        tenant_id: {
          equals: tenantId,
        },
      },
      {
        role: {
          equals: role,
        },
      },
      storeId
        ? {
            store: {
              equals: storeId,
            },
          }
        : {
            store: {
              exists: false,
            },
          },
    ]

    if (originalDoc?.id) {
      duplicateClauses.push({
        id: {
          not_equals: originalDoc.id,
        },
      })
    }

    const duplicateCheck = await find({
      collection: 'access_grants',
      where: {
        and: duplicateClauses,
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      pagination: false,
    })

    if ((duplicateCheck.docs?.length ?? 0) > 0) {
      throw new Error('동일한 user/tenant/role/store grant가 이미 존재합니다.')
    }
  }

  return data
}

export const AccessGrants: ExtendCollectType = {
  slug: 'access_grants',
  labels: COLLECTION_LABELS.access_grants,
  admin: {
    useAsTitle: 'role',
    group: ADMIN_GROUPS.ACCESS,
    defaultColumns: ['user', 'role', 'tenant_id', 'store', 'status'],
  },
  hooks: {
    beforeValidate: [validateAccessGrant],
  },
  fields: [
    {
      name: 'tenant_id',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      options: SCOPED_ROLES.map((role) => ({
        label: role,
        value: role,
      })),
      index: true,
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: ACCESS_GRANT_STATUSES.map((status) => ({
        label: status,
        value: status,
      })),
      index: true,
    },
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      index: true,
    },
    {
      name: 'note',
      type: 'textarea',
    },
  ],
}
