import { getDefaultRoleDefinition } from '@/access/permission-catalog'
import { getAuthorityLevelRank } from '@/access/permission-catalog'
import {
  ACCESS_GRANT_STATUSES,
  getUserAccessGrants,
} from '@/access/scoped-access'
import {
  getManagedRoleFilterWhereForAccessGrant,
  getManagedStoreFilterWhere,
  getManagedTenantFilterWhere,
} from '@/access/lightweight-access'
import { traceAccessStep } from '@/access/access-trace'
import {
  resolveTenantDocId,
  resolveTenantKey,
  type TenantValueLike,
} from '@/access/tenant-access'
import type { RoleScopeType } from '@/access/permission-catalog'
import { isSystemAdmin } from '@/access/roles'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'
import type { CollectionBeforeValidateHook, Where } from 'payload'

type RoleDoc = {
  id?: string | number | null
  key?: string | null
  scope_type?: RoleScopeType | null
  authority_level?: string | null
  rank?: number | null
  permissions?: Array<{ key?: string | null } | string | number> | null
  is_system_template?: boolean | null
  tenant?:
    | string
    | number
    | {
        id?: string | number | null
        tenant_id?: string | null
      }
    | null
}

type RequesterScopedRole = {
  tenantKey: string
  role: RoleDoc
  storeId: string | number | null
}

type StaffProfileApprovalDoc = {
  approval?: string | null
  id?: string | number | null
}

const topRoleRank = 1

async function ensureApprovedStaffProfile(args: {
  req: Parameters<CollectionBeforeValidateHook>[0]['req']
  userId: string | number
}) {
  const { req, userId } = args

  if (typeof req.payload?.find !== 'function') {
    return
  }

  const find = req.payload.find as (args: {
    collection: string
    where: unknown
    limit: number
    depth: number
    overrideAccess: boolean
    pagination: boolean
  }) => Promise<{ docs?: StaffProfileApprovalDoc[] }>

  const result = await find({
    collection: 'staff-profiles',
    where: {
      user: {
        equals: userId,
      },
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })

  const profile = result.docs?.[0] ?? null
  if (profile?.approval === 'approved') {
    return
  }

  throw new Error(
    '승인 완료된 staff profile이 없는 사용자에게는 권한을 부여할 수 없습니다.',
  )
}

async function getRoleFilterOptions(
  req: Parameters<CollectionBeforeValidateHook>[0]['req'],
): Promise<true | Where> {
  return getManagedRoleFilterWhereForAccessGrant(req)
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

function getRoleTenantKey(role: RoleDoc | null): string | null {
  if (!role?.tenant || typeof role.tenant !== 'object') {
    return null
  }

  const maybeTenantId = role.tenant.tenant_id
  return typeof maybeTenantId === 'string' && maybeTenantId.length > 0
    ? maybeTenantId
    : null
}

function getRolePermissionKeys(role: RoleDoc | null): string[] {
  const permissions = role?.permissions ?? []

  return permissions
    .map((permission) => {
      if (
        typeof permission === 'object' &&
        permission !== null &&
        'key' in permission
      ) {
        return typeof permission.key === 'string' ? permission.key : null
      }

      return null
    })
    .filter((permission): permission is string => Boolean(permission))
}

function roleHasPermission(
  role: RoleDoc | null,
  permissionKey: string,
): boolean {
  return getRolePermissionKeys(role).includes(permissionKey)
}

function normalizeRequesterRole(value: unknown): RoleDoc | null {
  if (typeof value === 'object' && value !== null) {
    return value as RoleDoc
  }

  if (typeof value === 'string') {
    const fallback = getDefaultRoleDefinition(value)
    if (fallback) {
      return {
        key: fallback.key,
        scope_type: fallback.scope_type,
        authority_level: fallback.authority_level,
        rank: fallback.rank,
        is_system_template: true,
        permissions: fallback.permissions.map((permission) => ({
          key: permission,
        })),
      }
    }
  }

  return null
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
        rank: fallback.rank,
        permissions: fallback.permissions.map((permission) => ({
          key: permission,
        })),
      }
    }
  }

  const embedded = normalizeRoleDoc(roleValue)
  if (embedded?.scope_type && (embedded?.rank || embedded?.authority_level)) {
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
    depth: 1,
    overrideAccess: true,
    pagination: false,
  })

  return result.docs?.[0] ?? null
}

function getRoleRank(role: RoleDoc | null): number | null {
  if (typeof role?.rank === 'number' && Number.isFinite(role.rank)) {
    return role.rank
  }

  if (typeof role?.authority_level === 'string') {
    switch (role.authority_level) {
      case 'owner':
      case 'admin':
      case 'manager':
      case 'viewer':
        return getAuthorityLevelRank(role.authority_level)
      default:
        return null
    }
  }

  return null
}

const validateAccessGrant: CollectionBeforeValidateHook = async ({
  data,
  originalDoc,
  req,
}) => {
  return traceAccessStep({
    req,
    stage: 'access-grants.validateAccessGrant',
    run: async () => {
      if (!data || typeof data !== 'object') {
        return data
      }

      const roleId = normalizeRoleId(data.role)
      const tenantValue =
        ((data as { tenant?: TenantValueLike }).tenant as
          | TenantValueLike
          | undefined) ??
        (typeof (data as { tenant_id?: unknown }).tenant_id === 'string'
          ? (data as { tenant_id: string }).tenant_id
          : null)
      const tenantId = await resolveTenantKey(req, tenantValue)
      const tenantDocId = await resolveTenantDocId(req, tenantValue)
      const storeId = normalizeStoreId(data.store)
      const userId = normalizeStoreId(data.user)
      const roleDoc = await resolveRoleDoc(req, data.role)

      if (
        !roleId ||
        !tenantId ||
        tenantDocId == null ||
        !userId ||
        !roleDoc?.scope_type ||
        getRoleRank(roleDoc) == null
      ) {
        return data
      }

      await ensureApprovedStaffProfile({
        req,
        userId,
      })

      if (roleDoc.scope_type === 'store' && !storeId) {
        throw new Error('store scope role에는 store가 필요합니다.')
      }

      if (roleDoc.scope_type === 'tenant' && storeId) {
        throw new Error('tenant scope role에는 store를 지정할 수 없습니다.')
      }

      const roleTenantKey = getRoleTenantKey(roleDoc)
      if (roleDoc.is_system_template === false) {
        if (!roleTenantKey) {
          throw new Error('tenant custom role에는 tenant가 필요합니다.')
        }

        if (roleTenantKey !== tenantId) {
          throw new Error('선택한 role은 해당 tenant에 속하지 않습니다.')
        }
      }

      if (!isSystemAdmin(req)) {
        const requesterGrants = await getUserAccessGrants(req)
        const requesterRoles: RequesterScopedRole[] = []

        for (const grant of requesterGrants) {
          const tenantKey = await resolveTenantKey(
            req,
            ((grant as { tenant?: TenantValueLike }).tenant as
              | TenantValueLike
              | undefined) ?? grant.tenant_id,
          )
          const role = normalizeRequesterRole(grant.role)

          if (
            tenantKey !== tenantId ||
            grant.status !== 'active' ||
            role == null ||
            getRoleRank(role) == null ||
            !role.scope_type
          ) {
            continue
          }

          requesterRoles.push({
            tenantKey,
            role,
            storeId: normalizeStoreId(grant.store),
          })
        }

        const canManageTargetTenant = requesterRoles.some(
          ({ role }) =>
            role.scope_type === 'tenant' &&
            roleHasPermission(role, 'access_grants.update'),
        )

        const canManageTargetStore =
          storeId != null &&
          requesterRoles.some(
            ({ role, storeId: requesterStoreId }) =>
              role.scope_type === 'store' &&
              requesterStoreId === storeId &&
              roleHasPermission(role, 'access_grants.update'),
          )

        if (!canManageTargetTenant && !canManageTargetStore) {
          throw new Error('이 tenant의 접근 권한을 관리할 수 없습니다.')
        }

        const canAssign = requesterRoles.some(
          ({ role, storeId: requesterStoreId }) => {
            const requesterRank = getRoleRank(role)
            const targetRank = getRoleRank(roleDoc)

            if (
              !role.scope_type ||
              requesterRank == null ||
              targetRank == null
            ) {
              return false
            }

            if (!roleHasPermission(role, 'access_grants.create')) {
              return false
            }

            if (
              role.scope_type === 'store' &&
              (roleDoc.scope_type !== 'store' || requesterStoreId !== storeId)
            ) {
              return false
            }

            if (requesterRank === topRoleRank) {
              return true
            }

            return requesterRank < targetRank
          },
        )

        if (!canAssign) {
          throw new Error(
            '자기보다 높거나 같은 수준의 권한은 부여할 수 없습니다.',
          )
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
            tenant: {
              equals: tenantDocId,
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
          throw new Error(
            '동일한 user/tenant/role/store grant가 이미 존재합니다.',
          )
        }
      }

      return data
    },
  })
}

export const AccessGrants: ExtendCollectType = {
  slug: 'access_grants',
  labels: COLLECTION_LABELS.access_grants,
  admin: {
    useAsTitle: 'role',
    group: ADMIN_GROUPS.ACCESS,
    description:
      '어떤 사람에게 어떤 역할을 맡길지 정하는 곳입니다. 브랜드/그룹 전체에 줄 수도 있고, 특정 매장에만 줄 수도 있습니다.',
    defaultColumns: ['user', 'role', 'tenant', 'store', 'status'],
  },
  hooks: {
    beforeValidate: [validateAccessGrant],
  },
  fields: [
    {
      name: 'tenant',
      type: 'relationship',
      relationTo: 'tenants',
      required: true,
      index: true,
      filterOptions: async ({ req }) =>
        getManagedTenantFilterWhere({
          req,
          resource: 'access_grants',
          action: 'create',
        }),
      admin: {
        description:
          '이 역할을 적용할 브랜드/그룹입니다. 선택한 역할과 같은 범위여야 합니다.',
      },
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      admin: {
        description: '이 역할을 맡길 사람입니다.',
      },
    },
    {
      name: 'role',
      type: 'relationship',
      required: true,
      relationTo: 'roles',
      index: true,
      filterOptions: async ({ req }) => getRoleFilterOptions(req),
      admin: {
        description:
          '이 사람에게 맡길 역할입니다. 공통 역할이나 같은 브랜드/그룹 안에서 만든 역할만 선택할 수 있습니다.',
      },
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
      admin: {
        description:
          '권한 사용 상태입니다. 사용 중지는 바로 효력이 멈추고, 초대됨은 아직 확정 전 상태로 남겨둔 값입니다.',
      },
    },
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      index: true,
      filterOptions: async ({ req }) =>
        getManagedStoreFilterWhere({
          req,
          resource: 'access_grants',
          action: 'create',
        }),
      admin: {
        description:
          '특정 매장에만 적용할 역할이면 매장을 선택합니다. 브랜드/그룹 전체 역할이면 비워둡니다.',
      },
    },
    {
      name: 'note',
      type: 'textarea',
      admin: {
        description: '권한을 준 이유나 운영 메모를 남깁니다.',
      },
    },
  ],
}
