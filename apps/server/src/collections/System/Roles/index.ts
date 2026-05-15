import {
  getDefaultRoleDefinition,
  getAuthorityLevelRank,
  ROLE_AUTHORITY_LEVELS,
  ROLE_SCOPE_TYPES,
  ROLE_STATUSES,
  type RoleScopeType,
} from '@/access/permission-catalog'
import {
  getGrantedTenantIdsForPermissionAnyScope,
  getUserAccessGrants,
} from '@/access/scoped-access'
import {
  canOpenCreatePageForPermission,
  getManagedTenantFilterWhere,
} from '@/access/lightweight-access'
import { traceAccessStep } from '@/access/access-trace'
import {
  resolveTenantDocId,
  resolveTenantKey,
  type TenantValueLike,
} from '@/access/tenant-access'
import { isSystemAdmin } from '@/access/roles'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'
import type { Access, CollectionBeforeValidateHook, Where } from 'payload'

type RoleDoc = {
  key?: string | null
  scope_type?: RoleScopeType | null
  authority_level?: string | null
  rank?: number | null
  permissions?: Array<{ key?: string | null } | string | number> | null
}

type AccessGrantDoc = {
  tenant_id?: string | null
  tenant?: TenantValueLike
  status?: string | null
  role?: string | number | RoleDoc | null
}

const roleManagementMaxRank = 2
const topRoleRank = 1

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
      rank: fallback.rank,
    }
  }

  return null
}

async function resolveGrantRoleDoc(
  req: Parameters<Access>[0]['req'],
  roleValue: AccessGrantDoc['role'],
): Promise<RoleDoc | null> {
  const embedded = normalizeRoleDoc(roleValue)
  if (embedded) {
    return embedded
  }

  const roleId =
    typeof roleValue === 'string' || typeof roleValue === 'number'
      ? roleValue
      : null

  if (roleId == null || typeof req.payload?.find !== 'function') {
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

  if (
    typeof role?.authority_level === 'string' &&
    ROLE_AUTHORITY_LEVELS.includes(role.authority_level as never)
  ) {
    return getAuthorityLevelRank(role.authority_level as never)
  }

  return null
}

function roleHasPermission(
  role: RoleDoc | null,
  permissionKey: string,
): boolean {
  const embeddedPermissions = role?.permissions ?? []
  const embeddedPermissionKeys = embeddedPermissions
    .map((permission) => {
      if (
        typeof permission === 'object' &&
        permission !== null &&
        'key' in permission
      ) {
        return typeof permission.key === 'string' ? permission.key : null
      }

      return typeof permission === 'string' ? permission : null
    })
    .filter((key): key is string => typeof key === 'string')

  if (embeddedPermissionKeys.includes(permissionKey)) {
    return true
  }

  if (typeof role?.key !== 'string') {
    return false
  }

  const fallback = getDefaultRoleDefinition(role.key)
  return fallback?.permissions.includes(permissionKey as never) ?? false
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

function getRequestData(data: unknown): Record<string, unknown> | null {
  return data && typeof data === 'object'
    ? (data as Record<string, unknown>)
    : null
}

async function getRoleWritableTenantKeys(
  req: Parameters<Access>[0]['req'],
  action: 'create' | 'update',
): Promise<string[]> {
  const grants = await getUserAccessGrants(req)

  return [
    ...new Set(
      (
        await Promise.all(
          grants.map(async (grant) => {
            if (grant.status !== 'active') {
              return null
            }

            const role = await resolveGrantRoleDoc(req, grant.role)
            const rank = getRoleRank(role)
            const allowed = Boolean(
              role?.scope_type === 'tenant' &&
              rank != null &&
              rank <= roleManagementMaxRank &&
              roleHasPermission(role, `roles.${action}`),
            )
            if (!allowed) {
              return null
            }

            return resolveTenantKey(req, grant.tenant ?? grant.tenant_id)
          }),
        )
      ).filter(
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
  if (tenantKeys.length === 0) {
    return []
  }

  return (
    await Promise.all(
      tenantKeys.map((tenantKey) => resolveTenantDocId(req, tenantKey)),
    )
  ).filter(
    (tenantId): tenantId is string | number =>
      typeof tenantId === 'string' || typeof tenantId === 'number',
  )
}

async function getRoleTenantFilterOptions(
  req: Parameters<Access>[0]['req'],
): Promise<true | Where> {
  return getManagedTenantFilterWhere({
    req,
    resource: 'roles',
    action: 'create',
  })
}

async function getBestWritableRoleRankForTenant(
  req: Parameters<Access>[0]['req'],
  tenantKey: string,
): Promise<number | null> {
  const grants = await getUserAccessGrants(req)
  const ranks = (
    await Promise.all(
      grants.map(async (grant) => {
        if (grant.status !== 'active') {
          return null
        }

        const role = await resolveGrantRoleDoc(req, grant.role)
        const rank = getRoleRank(role)
        if (
          role?.scope_type !== 'tenant' ||
          rank == null ||
          rank > roleManagementMaxRank ||
          (!roleHasPermission(role, 'roles.create') &&
            !roleHasPermission(role, 'roles.update'))
        ) {
          return null
        }

        const grantTenantKey = await resolveTenantKey(
          req,
          grant.tenant ?? grant.tenant_id,
        )

        return grantTenantKey === tenantKey ? rank : null
      }),
    )
  ).filter((rank): rank is number => typeof rank === 'number')

  if (ranks.length === 0) {
    return null
  }

  return Math.min(...ranks)
}

const readAccess: Access = async ({ req }) => {
  return traceAccessStep({
    req,
    stage: 'roles.readAccess',
    run: async () => {
      if (isSystemAdmin(req)) {
        return true
      }

      const readableTenantKeys = await getGrantedTenantIdsForPermissionAnyScope(
        req,
        'roles',
        'read',
      )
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
    },
  })
}

const createAccess: Access = async ({ req, data }) => {
  return traceAccessStep({
    req,
    stage: 'roles.createAccess',
    run: async () => {
      if (isSystemAdmin(req)) {
        return true
      }

      if (!(await canOpenCreatePageForPermission(req, 'roles'))) {
        return false
      }

      const roleData = getRequestData(data)
      const hasRoleCreateInput =
        !!roleData &&
        ('key' in roleData ||
          'tenant' in roleData ||
          'is_system_template' in roleData ||
          'rank' in roleData ||
          'scope_type' in roleData ||
          'permissions' in roleData)

      if (!hasRoleCreateInput) {
        return true
      }

      if (roleData?.is_system_template === true) {
        return false
      }

      const targetTenantId = normalizeTenantId(roleData?.tenant)
      if (!targetTenantId) {
        return false
      }

      const writableTenantKeys = await getGrantedTenantIdsForPermissionAnyScope(
        req,
        'roles',
        'create',
      )
      const tenantDocIds = await resolveTenantDocIds(req, writableTenantKeys)
      return tenantDocIds.includes(targetTenantId)
    },
  })
}

const updateAccess: Access = async ({ req }) => {
  if (isSystemAdmin(req)) {
    return true
  }

  const writableTenantKeys = await getGrantedTenantIdsForPermissionAnyScope(
    req,
    'roles',
    'update',
  )
  if (writableTenantKeys.length === 0) {
    return false
  }

  const tenantDocIds = await resolveTenantDocIds(req, writableTenantKeys)
  if (tenantDocIds.length === 0) {
    return false
  }

  return {
    and: [
      {
        is_system_template: {
          equals: false,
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

const validateRole: CollectionBeforeValidateHook = async ({
  context,
  data,
  originalDoc,
  req,
}) => {
  return traceAccessStep({
    req,
    stage: 'roles.validateRole',
    run: async () => {
      const shouldBypassAccessCatalogValidation = Boolean(
        (context &&
          typeof context === 'object' &&
          'syncAccessCatalog' in context &&
          context.syncAccessCatalog === true) ||
        (req.context &&
          typeof req.context === 'object' &&
          'syncAccessCatalog' in req.context &&
          req.context.syncAccessCatalog === true),
      )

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
        normalizeTenantId(nextData.tenant) ??
        normalizeTenantId(originalDoc?.tenant)
      const rank =
        typeof nextData.rank === 'number'
          ? nextData.rank
          : typeof originalDoc?.rank === 'number'
            ? originalDoc.rank
            : null

      if (isSystemTemplate) {
        nextData.tenant = null
      } else if (!tenantId) {
        throw new Error('tenant custom role에는 tenant가 필요합니다.')
      }

      if (rank == null || !Number.isInteger(rank) || rank < 1) {
        throw new Error('role rank는 1 이상의 정수여야 합니다.')
      }

      if (!isSystemAdmin(req) && !shouldBypassAccessCatalogValidation) {
        if (isSystemTemplate) {
          throw new Error(
            'system template role은 system admin만 관리할 수 있습니다.',
          )
        }

        const writableTenantKeys = await getRoleWritableTenantKeys(
          req,
          'update',
        )
        const tenantDocIds = await resolveTenantDocIds(req, writableTenantKeys)

        if (!tenantId || !tenantDocIds.includes(tenantId)) {
          throw new Error(
            '자신이 관리하는 tenant의 role만 생성하거나 수정할 수 있습니다.',
          )
        }

        const targetTenantKey = await resolveTenantKey(req, tenantId)
        if (!targetTenantKey) {
          throw new Error('role tenant를 확인할 수 없습니다.')
        }

        const requesterRank = await getBestWritableRoleRankForTenant(
          req,
          targetTenantKey,
        )

        if (
          requesterRank == null ||
          (requesterRank !== topRoleRank && rank <= requesterRank)
        ) {
          throw new Error(
            '자기보다 높거나 같은 등급의 역할은 만들거나 수정할 수 없습니다.',
          )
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
    },
  })
}

export const Roles: ExtendCollectType = {
  slug: 'roles',
  labels: COLLECTION_LABELS.roles,
  admin: {
    useAsTitle: 'label',
    group: ADMIN_GROUPS.ACCESS,
    description:
      '역할 이름과 그 역할이 할 수 있는 일을 정리해두는 곳입니다. 공용 역할도 있고, 특정 브랜드/그룹 안에서만 쓰는 역할도 만들 수 있습니다.',
    defaultColumns: [
      'key',
      'label',
      'tenant',
      'scope_type',
      'authority_level',
      'rank',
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
      admin: {
        description:
          '역할을 구분하기 위한 내부 코드입니다. 같은 브랜드/그룹 안에서는 같은 코드를 중복해서 쓸 수 없습니다.',
      },
    },
    {
      name: 'label',
      type: 'text',
      required: true,
      admin: {
        description:
          '화면에서 보이는 역할 이름입니다. 예: 매장 운영자, 리뷰 담당자',
      },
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
      admin: {
        description:
          '이 역할이 어디까지 적용되는지 정합니다. 브랜드/그룹 전체 역할인지, 특정 매장 역할인지 구분합니다.',
      },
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
      admin: {
        description:
          '역할의 책임 수준입니다. 소유자 > 관리자 > 담당자 > 조회 전용 순서로 범위가 넓습니다.',
      },
    },
    {
      name: 'rank',
      type: 'number',
      required: true,
      index: true,
      min: 1,
      admin: {
        description:
          '역할의 등급입니다. 1등급이 가장 높고 숫자가 커질수록 낮아집니다. 같은 브랜드/그룹 안에서는 자기보다 높은 역할만 만들거나 맡길 수 있습니다.',
      },
    },
    {
      name: 'permissions',
      type: 'relationship',
      relationTo: 'permissions',
      hasMany: true,
      required: true,
      admin: {
        description:
          '이 역할이 할 수 있는 일 목록입니다. 예를 들어 조회, 등록, 수정, 삭제, 관리자 화면 접근 여부를 정합니다.',
      },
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
      admin: {
        description:
          '이 역할을 현재 사용할 수 있는지 정합니다. 사용 중지로 바꾸면 연결된 사람도 이 역할 권한을 더 이상 쓰지 못합니다.',
      },
    },
    {
      name: 'is_system_template',
      type: 'checkbox',
      required: true,
      defaultValue: false,
      admin: {
        description:
          '체크하면 모든 브랜드/그룹에서 공통으로 쓰는 기본 역할입니다. 체크하지 않으면 특정 브랜드/그룹 전용 역할입니다.',
      },
    },
    {
      name: 'tenant',
      type: 'relationship',
      relationTo: 'tenants',
      index: true,
      filterOptions: async ({ req }) => getRoleTenantFilterOptions(req),
      admin: {
        description:
          '이 역할을 사용할 브랜드/그룹입니다. 공통 역할이면 비워둡니다.',
      },
    },
    {
      name: 'note',
      type: 'textarea',
      admin: {
        description: '운영자가 참고할 메모를 남깁니다.',
      },
    },
  ],
}
