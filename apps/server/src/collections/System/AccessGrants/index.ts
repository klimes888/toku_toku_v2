import { getDefaultRoleDefinition } from '@/access/permission-catalog'
import {
  ACCESS_GRANT_STATUSES,
  getUserAccessGrants,
} from '@/access/scoped-access'
import type { RoleAuthorityLevel, RoleScopeType } from '@/access/permission-catalog'
import { isSystemAdmin } from '@/access/roles'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'
import type { CollectionBeforeValidateHook } from 'payload'

type RoleDoc = {
  id?: string | number | null
  key?: string | null
  scope_type?: RoleScopeType | null
  authority_level?: RoleAuthorityLevel | null
}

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

function normalizeRoleId(value: unknown): string | number | null {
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

function normalizeRoleDoc(value: unknown): RoleDoc | null {
  if (!value || typeof value !== 'object') {
    return null
  }

  return value as RoleDoc
}

async function resolveRoleDoc(
  req: Parameters<CollectionBeforeValidateHook>[0]['req'],
  roleValue: unknown,
): Promise<RoleDoc | null> {
  if (typeof roleValue === 'string') {
    const fallback = getDefaultRoleDefinition(roleValue)
    if (fallback) {
      return {
        key: fallback.key,
        scope_type: fallback.scope_type,
        authority_level: fallback.authority_level,
      }
    }
  }

  const embedded = normalizeRoleDoc(roleValue)
  if (embedded?.scope_type && embedded?.authority_level) {
    return embedded
  }

  const roleId = normalizeRoleId(roleValue)
  if (!roleId || typeof req.payload?.find !== 'function') {
    return null
  }

  const find = req.payload.find as (args: {
    collection: string
    where: unknown
    limit: number
    depth: number
    overrideAccess: boolean
    pagination: boolean
  }) => Promise<{ docs?: RoleDoc[] }>

  const result = await find({
    collection: 'roles',
    where: {
      id: {
        equals: roleId,
      },
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })

  return result.docs?.[0] ?? null
}

const validateAccessGrant: CollectionBeforeValidateHook = async ({
  data,
  originalDoc,
  req,
}) => {
  if (!data || typeof data !== 'object') {
    return data
  }

  const roleId = normalizeRoleId(data.role)
  const tenantId = typeof data.tenant_id === 'string' ? data.tenant_id : null
  const storeId = normalizeStoreId(data.store)
  const userId = normalizeStoreId(data.user)
  const roleDoc = await resolveRoleDoc(req, data.role)

  if (!roleId || !tenantId || !userId || !roleDoc?.scope_type || !roleDoc?.authority_level) {
    return data
  }

  if (roleDoc.scope_type === 'store' && !storeId) {
    throw new Error('store scope role에는 store가 필요합니다.')
  }

  if (roleDoc.scope_type === 'tenant' && storeId) {
    throw new Error('tenant scope role에는 store를 지정할 수 없습니다.')
  }

  if (!isSystemAdmin(req)) {
    const requesterGrants = await getUserAccessGrants(req)
    const requesterRoles = requesterGrants
      .filter((grant) => grant.tenant_id === tenantId)
      .map((grant) => {
        if (typeof grant.role === 'object' && grant.role !== null) {
          return grant.role as RoleDoc
        }

        if (typeof grant.role === 'string') {
          const fallback = getDefaultRoleDefinition(grant.role)
          if (fallback) {
            return {
              key: fallback.key,
              scope_type: fallback.scope_type,
              authority_level: fallback.authority_level,
            } satisfies RoleDoc
          }
        }

        return null
      })
      .filter((role): role is RoleDoc => Boolean(role?.authority_level))

    const isTenantOwner = requesterRoles.some(
      (role) => role.scope_type === 'tenant' && role.authority_level === 'owner',
    )
    const isTenantAdmin = requesterRoles.some(
      (role) =>
        role.scope_type === 'tenant' &&
        (role.authority_level === 'owner' || role.authority_level === 'admin'),
    )

    if (!isTenantOwner && !isTenantAdmin) {
      throw new Error('이 tenant의 접근 권한을 관리할 수 없습니다.')
    }

    if (!isTenantOwner && roleDoc.authority_level === 'owner') {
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
          equals: roleId,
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
      type: 'relationship',
      required: true,
      relationTo: 'roles',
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
