import type { Permission, PermissionAction, PermissionResource } from './permissions'
import { PERMISSION_ACTIONS, toPermission } from './permissions'

export const MANAGED_PERMISSION_RESOURCES = [
  'roles',
  'access_grants',
  'stores',
  'menus',
  'menu-groups',
  'reviews',
  'images',
  'staff-profiles',
  'feature_tags',
  'popular-times',
  'store_opening_hours',
  'store_special_hours',
  'store_price_range',
  'ratings',
  'payments',
  'seats',
] as const satisfies readonly PermissionResource[]

export const PERMISSION_SCOPE_SUPPORTS = [
  'tenant',
  'store',
  'both',
] as const

export const ROLE_SCOPE_TYPES = ['tenant', 'store'] as const
export const ROLE_AUTHORITY_LEVELS = [
  'owner',
  'admin',
  'manager',
  'viewer',
] as const
export const ROLE_STATUSES = ['active', 'disabled'] as const

export type ManagedPermissionResource =
  (typeof MANAGED_PERMISSION_RESOURCES)[number]
export type PermissionScopeSupport =
  (typeof PERMISSION_SCOPE_SUPPORTS)[number]
export type RoleScopeType = (typeof ROLE_SCOPE_TYPES)[number]
export type RoleAuthorityLevel = (typeof ROLE_AUTHORITY_LEVELS)[number]
export type RoleStatus = (typeof ROLE_STATUSES)[number]

export type PermissionDefinition = {
  key: Permission
  resource: ManagedPermissionResource
  action: PermissionAction
  label: string
  scope_support: PermissionScopeSupport
}

export type RoleDefinition = {
  key: string
  label: string
  scope_type: RoleScopeType
  authority_level: RoleAuthorityLevel
  rank: number
  status: RoleStatus
  is_system_template: boolean
  permissions: Permission[]
}

export const ROLE_RANK_BY_AUTHORITY_LEVEL: Readonly<
  Record<RoleAuthorityLevel, number>
> = {
  owner: 1,
  admin: 2,
  manager: 3,
  viewer: 4,
}

export function getAuthorityLevelRank(
  level: RoleAuthorityLevel,
): number {
  return ROLE_RANK_BY_AUTHORITY_LEVEL[level]
}

const STORE_SCOPED_PERMISSION_RESOURCES = new Set<ManagedPermissionResource>([
  'roles',
  'access_grants',
  'staff-profiles',
  'stores',
  'menus',
  'menu-groups',
  'reviews',
  'popular-times',
  'store_opening_hours',
  'store_special_hours',
  'store_price_range',
  'ratings',
  'payments',
  'seats',
])

function titleizeResource(resource: string): string {
  return resource
    .split(/[_-]/g)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function titleizeAction(action: PermissionAction): string {
  if (action === 'admin_ui_access') {
    return 'Admin Access'
  }

  return action.charAt(0).toUpperCase() + action.slice(1)
}

function getScopeSupport(
  resource: ManagedPermissionResource,
): PermissionScopeSupport {
  return STORE_SCOPED_PERMISSION_RESOURCES.has(resource) ? 'both' : 'tenant'
}

export function buildManagedPermissionDefinitions(): PermissionDefinition[] {
  return MANAGED_PERMISSION_RESOURCES.flatMap((resource) =>
    PERMISSION_ACTIONS.map((action) => ({
      key: toPermission(resource, action),
      resource,
      action,
      label: `${titleizeResource(resource)} ${titleizeAction(action)}`,
      scope_support: getScopeSupport(resource),
    })),
  )
}

function buildPermissions(
  resources: readonly ManagedPermissionResource[],
  actions: readonly PermissionAction[],
): Permission[] {
  return resources.flatMap((resource) =>
    actions.map((action) => toPermission(resource, action)),
  )
}

const adminCrudActions = [
  'read',
  'create',
  'update',
  'delete',
  'admin_ui_access',
] as const satisfies readonly PermissionAction[]

const adminRwActions = [
  'read',
  'create',
  'update',
  'admin_ui_access',
] as const satisfies readonly PermissionAction[]

const viewerActions = [
  'read',
  'admin_ui_access',
] as const satisfies readonly PermissionAction[]

const MANAGED_OPERATIONAL_RESOURCES = [
  'stores',
  'menus',
  'menu-groups',
  'reviews',
  'images',
  'staff-profiles',
  'feature_tags',
  'popular-times',
  'store_opening_hours',
  'store_special_hours',
  'store_price_range',
  'ratings',
  'payments',
  'seats',
] as const satisfies readonly ManagedPermissionResource[]

const GRANT_MANAGEMENT_RESOURCE = ['access_grants'] as const satisfies readonly ManagedPermissionResource[]
const ROLE_DEFINITION_RESOURCE = ['roles'] as const satisfies readonly ManagedPermissionResource[]
const roleDefinitionStoreReadActions = [
  'read',
] as const satisfies readonly PermissionAction[]
const roleDefinitionWriteActions = [
  'read',
  'create',
  'update',
  'admin_ui_access',
] as const satisfies readonly PermissionAction[]

export const DEFAULT_ROLE_DEFINITIONS: RoleDefinition[] = [
  {
    key: 'tenant_owner',
    label: 'Tenant Owner',
    scope_type: 'tenant',
    authority_level: 'owner',
    rank: getAuthorityLevelRank('owner'),
    status: 'active',
    is_system_template: true,
    permissions: [
      ...buildPermissions(ROLE_DEFINITION_RESOURCE, roleDefinitionWriteActions),
      ...buildPermissions(MANAGED_OPERATIONAL_RESOURCES, adminCrudActions),
      ...buildPermissions(GRANT_MANAGEMENT_RESOURCE, adminCrudActions),
    ],
  },
  {
    key: 'tenant_admin',
    label: 'Tenant Admin',
    scope_type: 'tenant',
    authority_level: 'admin',
    rank: getAuthorityLevelRank('admin'),
    status: 'active',
    is_system_template: true,
    permissions: [
      ...buildPermissions(ROLE_DEFINITION_RESOURCE, roleDefinitionWriteActions),
      ...buildPermissions(MANAGED_OPERATIONAL_RESOURCES, adminCrudActions),
      ...buildPermissions(GRANT_MANAGEMENT_RESOURCE, adminCrudActions),
    ],
  },
  {
    key: 'tenant_manager',
    label: 'Tenant Manager',
    scope_type: 'tenant',
    authority_level: 'manager',
    rank: getAuthorityLevelRank('manager'),
    status: 'active',
    is_system_template: true,
    permissions: buildPermissions(MANAGED_OPERATIONAL_RESOURCES, adminRwActions),
  },
  {
    key: 'tenant_viewer',
    label: 'Tenant Viewer',
    scope_type: 'tenant',
    authority_level: 'viewer',
    rank: getAuthorityLevelRank('viewer'),
    status: 'active',
    is_system_template: true,
    permissions: buildPermissions(MANAGED_OPERATIONAL_RESOURCES, viewerActions),
  },
  {
    key: 'store_owner',
    label: 'Store Owner',
    scope_type: 'store',
    authority_level: 'owner',
    rank: getAuthorityLevelRank('owner'),
    status: 'active',
    is_system_template: true,
    permissions: [
      ...buildPermissions(ROLE_DEFINITION_RESOURCE, roleDefinitionStoreReadActions),
      ...buildPermissions(MANAGED_OPERATIONAL_RESOURCES, adminCrudActions),
      ...buildPermissions(GRANT_MANAGEMENT_RESOURCE, adminCrudActions),
    ],
  },
  {
    key: 'store_admin',
    label: 'Store Admin',
    scope_type: 'store',
    authority_level: 'admin',
    rank: getAuthorityLevelRank('admin'),
    status: 'active',
    is_system_template: true,
    permissions: [
      ...buildPermissions(ROLE_DEFINITION_RESOURCE, roleDefinitionStoreReadActions),
      ...buildPermissions(MANAGED_OPERATIONAL_RESOURCES, adminCrudActions),
      ...buildPermissions(GRANT_MANAGEMENT_RESOURCE, adminCrudActions),
    ],
  },
  {
    key: 'store_manager',
    label: 'Store Manager',
    scope_type: 'store',
    authority_level: 'manager',
    rank: getAuthorityLevelRank('manager'),
    status: 'active',
    is_system_template: true,
    permissions: buildPermissions(MANAGED_OPERATIONAL_RESOURCES, adminRwActions),
  },
  {
    key: 'store_viewer',
    label: 'Store Viewer',
    scope_type: 'store',
    authority_level: 'viewer',
    rank: getAuthorityLevelRank('viewer'),
    status: 'active',
    is_system_template: true,
    permissions: buildPermissions(MANAGED_OPERATIONAL_RESOURCES, viewerActions),
  },
]

const defaultRoleDefinitionMap = new Map(
  DEFAULT_ROLE_DEFINITIONS.map((role) => [role.key, role]),
)

export function getDefaultRoleDefinition(
  key: string,
): RoleDefinition | undefined {
  return defaultRoleDefinitionMap.get(key)
}
