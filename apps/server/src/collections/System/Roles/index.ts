import {
  getDefaultRoleDefinition,
  ROLE_AUTHORITY_LEVELS,
  ROLE_SCOPE_TYPES,
  ROLE_STATUSES,
  type RoleAuthorityLevel,
  type RoleScopeType,
} from '@/access/permission-catalog'
import { getUserAccessGrants } from '@/access/scoped-access'
import { isSystemAdmin } from '@/access/roles'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'
import type { Access, CollectionBeforeValidateHook, Where } from 'payload'

type RoleDoc = {
  key?: string | null
  scope_type?: RoleScopeType | null
  authority_level?: RoleAuthorityLevel | null
}

type AccessGrantDoc = {
  tenant_id?: string | null
  status?: string | null
  role?: string | number | RoleDoc | null
}

type TenantDoc = {
  id?: string | number | null
  tenant_id?: string | null
}

const roleManagementLevels: readonly RoleAuthorityLevel[] = ['owner', 'admin']

function normalizeRoleDoc(role: AccessGrantDoc['role']): RoleDoc | null {
  if (typeof role === 'object' && role !== null) {
    return role as RoleDoc
  }

  if (typeof role === 'string') {
    const fallback = getDefaultRoleDefinition(role)
    if (!fallback) {
      return null
    }

    return {
      key: fallback.key,
      scope_type: fallback.scope_type,
      authority_level: fallback.authority_level,
    }
  }

  return null
}

function normalizeTenantId(value: unknown): string | number | null {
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

function getRequestData(
  data: unknown,
): Record<string, unknown> | null {
  return data && typeof data === 'object'
    ? (data as Record<string, unknown>)
    : null
}

async function getRoleReadableTenantKeys(
  req: Parameters<Access>[0]['req'],
): Promise<string[]> {
  const grants = await getUserAccessGrants(req)

  return [
    ...new Set(
      grants
        .filter((grant) => {
          if (grant.status !== 'active') {
            return false
          }

          const role = normalizeRoleDoc(grant.role)
          return Boolean(
            role?.authority_level &&
              roleManagementLevels.includes(role.authority_level),
          )
        })
        .map((grant) => grant.tenant_id)
        .filter(
          (tenantId): tenantId is string =>
            typeof tenantId === 'string' && tenantId.length > 0,
        ),
    ),
  ]
}

async function getRoleWritableTenantKeys(
  req: Parameters<Access>[0]['req'],
): Promise<string[]> {
  const grants = await getUserAccessGrants(req)

  return [
    ...new Set(
      grants
        .filter((grant) => {
          if (grant.status !== 'active') {
            return false
          }

          const role = normalizeRoleDoc(grant.role)
          return Boolean(
            role?.scope_type === 'tenant' &&
              role.authority_level &&
              roleManagementLevels.includes(role.authority_level),
          )
        })
        .map((grant) => grant.tenant_id)
        .filter(
          (tenantId): tenantId is string =>
            typeof tenantId === 'string' && tenantId.length > 0,
        ),
    ),
  ]
}

async function resolveTenantDocIds(
  req: Parameters<Access>[0]['req'],
  tenantKeys: string[],
): Promise<Array<string | number>> {
  if (tenantKeys.length === 0 || typeof req.payload?.find !== 'function') {
    return []
  }

  const find = req.payload.find as (args: {
    collection: string
    where: unknown
    limit: number
    depth: number
    overrideAccess: boolean
    pagination: boolean
  }) => Promise<{ docs?: TenantDoc[] }>

  const result = await find({
    collection: 'tenants',
    where: {
      tenant_id: {
        in: tenantKeys,
      },
    },
    limit: tenantKeys.length + 10,
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })

  return (result.docs ?? [])
    .map((doc) => doc.id)
    .filter(
      (tenantId): tenantId is string | number =>
        typeof tenantId === 'string' || typeof tenantId === 'number',
    )
}

const readAccess: Access = async ({ req }) => {
  if (isSystemAdmin(req)) {
    return true
  }

  const readableTenantKeys = await getRoleReadableTenantKeys(req)
  if (readableTenantKeys.length === 0) {
    return false
  }

  const tenantDocIds = await resolveTenantDocIds(req, readableTenantKeys)
  if (tenantDocIds.length === 0) {
    return {
      is_system_template: {
        equals: true,
      },
    } as Where
  }

  return {
    or: [
      {
        is_system_template: {
          equals: true,
        },
      } as Where,
      {
        tenant: {
          in: tenantDocIds,
        },
      } as Where,
    ],
  }
}

const createAccess: Access = async ({ req, data }) => {
  if (isSystemAdmin(req)) {
    return true
  }

  const writableTenantKeys = await getRoleWritableTenantKeys(req)
  if (writableTenantKeys.length === 0) {
    return false
  }

  const roleData = getRequestData(data)
  if (roleData?.is_system_template === true) {
    return false
  }

  const targetTenantId = normalizeTenantId(roleData?.tenant)
  if (!targetTenantId) {
    return false
  }

  const tenantDocIds = await resolveTenantDocIds(req, writableTenantKeys)
  return tenantDocIds.includes(targetTenantId)
}

const updateAccess: Access = async ({ req }) => {
  if (isSystemAdmin(req)) {
    return true
  }

  const writableTenantKeys = await getRoleWritableTenantKeys(req)
  if (writableTenantKeys.length === 0) {
    return false
  }

  const tenantDocIds = await resolveTenantDocIds(req, writableTenantKeys)
  if (tenantDocIds.length === 0) {
    return false
  }

  return {
    and: [
      ({
        is_system_template: {
          equals: false,
        },
      } as Where),
      ({
        tenant: {
          in: tenantDocIds,
        },
      } as Where),
    ],
  }
}

const validateRole: CollectionBeforeValidateHook = async ({
  data,
  originalDoc,
  req,
}) => {
  if (!data || typeof data !== 'object') {
    return data
  }

  const nextData = data as Record<string, unknown>
  const key =
    (typeof nextData.key === 'string' ? nextData.key : null) ??
    (typeof originalDoc?.key === 'string' ? originalDoc.key : null)
  const isSystemTemplate =
    typeof nextData.is_system_template === 'boolean'
      ? nextData.is_system_template
      : Boolean(originalDoc?.is_system_template)
  const tenantId =
    normalizeTenantId(nextData.tenant) ?? normalizeTenantId(originalDoc?.tenant)

  if (isSystemTemplate) {
    nextData.tenant = null
  } else if (!tenantId) {
    throw new Error('tenant custom role에는 tenant가 필요합니다.')
  }

  if (!isSystemAdmin(req)) {
    if (isSystemTemplate) {
      throw new Error('system template role은 system admin만 관리할 수 있습니다.')
    }

    const writableTenantKeys = await getRoleWritableTenantKeys(req)
    const tenantDocIds = await resolveTenantDocIds(req, writableTenantKeys)

    if (!tenantId || !tenantDocIds.includes(tenantId)) {
      throw new Error('자신이 관리하는 tenant의 role만 생성하거나 수정할 수 있습니다.')
    }
  }

  if (typeof req.payload?.find !== 'function' || !key) {
    return data
  }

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
      key: {
        equals: key,
      },
    },
    isSystemTemplate
      ? {
          is_system_template: {
            equals: true,
          },
        }
      : {
          tenant: {
            equals: tenantId,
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
    collection: 'roles',
    where: {
      and: duplicateClauses,
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })

  if ((duplicateCheck.docs?.length ?? 0) > 0) {
    throw new Error('같은 tenant 안에 동일한 key의 role이 이미 존재합니다.')
  }

  return data
}

export const Roles: ExtendCollectType = {
  slug: 'roles',
  labels: COLLECTION_LABELS.roles,
  admin: {
    useAsTitle: 'label',
    group: ADMIN_GROUPS.ACCESS,
    defaultColumns: [
      'key',
      'label',
      'tenant',
      'scope_type',
      'authority_level',
      'status',
      'is_system_template',
    ],
  },
  access: {
    read: readAccess,
    create: createAccess,
    update: updateAccess,
    delete: async ({ req }) => isSystemAdmin(req),
  },
  hooks: {
    beforeValidate: [validateRole],
  },
  fields: [
    {
      name: 'key',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'label',
      type: 'text',
      required: true,
    },
    {
      name: 'scope_type',
      type: 'select',
      required: true,
      options: ROLE_SCOPE_TYPES.map((scope) => ({
        label: scope,
        value: scope,
      })),
      index: true,
    },
    {
      name: 'authority_level',
      type: 'select',
      required: true,
      options: ROLE_AUTHORITY_LEVELS.map((level) => ({
        label: level,
        value: level,
      })),
      index: true,
    },
    {
      name: 'permissions',
      type: 'relationship',
      relationTo: 'permissions',
      hasMany: true,
      required: true,
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: ROLE_STATUSES.map((status) => ({
        label: status,
        value: status,
      })),
      index: true,
    },
    {
      name: 'is_system_template',
      type: 'checkbox',
      required: true,
      defaultValue: false,
    },
    {
      name: 'tenant',
      type: 'relationship',
      relationTo: 'tenants',
      index: true,
    },
    {
      name: 'note',
      type: 'textarea',
    },
  ],
}
