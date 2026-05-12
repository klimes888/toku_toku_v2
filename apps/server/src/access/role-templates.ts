import type { Permission, PermissionAction, PermissionResource } from './permissions'
import { toPermission } from './permissions'

export const ADMIN_ROLE_TEMPLATE_SCOPES = ['system', 'tenant', 'store'] as const

export type AdminRoleTemplateScope =
  (typeof ADMIN_ROLE_TEMPLATE_SCOPES)[number]

export type AdminRoleTemplate = {
  key: string
  label: string
  scope: AdminRoleTemplateScope
  permissions: Permission[]
}

function buildPermissions(
  resources: PermissionResource[],
  actions: PermissionAction[],
): Permission[] {
  return resources.flatMap((resource) =>
    actions.map((action) => toPermission(resource, action)),
  )
}

const storeManagementResources: PermissionResource[] = [
  'stores',
  'menus',
  'menu-groups',
  'images',
  'store_opening_hours',
  'store_special_hours',
  'store_price_range',
  'ratings',
  'payments',
  'seats',
  'popular-times',
]

const reviewManagementResources: PermissionResource[] = [
  'reviews',
  'images',
]

const featureManagementResources: PermissionResource[] = [
  'feature_stores',
  'feature_tags',
  'images',
]

const adminCrudActions: PermissionAction[] = [
  'read',
  'create',
  'update',
  'delete',
  'admin_ui_access',
]

const adminRwActions: PermissionAction[] = [
  'read',
  'create',
  'update',
  'admin_ui_access',
]

const viewerActions: PermissionAction[] = [
  'read',
  'admin_ui_access',
]

export const ADMIN_ROLE_TEMPLATES: AdminRoleTemplate[] = [
  {
    key: 'system_store_admin',
    label: 'System Store Admin',
    scope: 'system',
    permissions: buildPermissions(storeManagementResources, adminCrudActions),
  },
  {
    key: 'system_review_admin',
    label: 'System Review Admin',
    scope: 'system',
    permissions: buildPermissions(reviewManagementResources, adminCrudActions),
  },
  {
    key: 'system_feature_admin',
    label: 'System Feature Admin',
    scope: 'system',
    permissions: buildPermissions(featureManagementResources, adminRwActions),
  },
  {
    key: 'tenant_store_admin',
    label: 'Tenant Store Admin',
    scope: 'tenant',
    permissions: buildPermissions(storeManagementResources, adminCrudActions),
  },
  {
    key: 'tenant_review_admin',
    label: 'Tenant Review Admin',
    scope: 'tenant',
    permissions: buildPermissions(reviewManagementResources, adminCrudActions),
  },
  {
    key: 'tenant_feature_admin',
    label: 'Tenant Feature Admin',
    scope: 'tenant',
    permissions: buildPermissions(featureManagementResources, adminRwActions),
  },
  {
    key: 'tenant_viewer',
    label: 'Tenant Viewer',
    scope: 'tenant',
    permissions: buildPermissions(
      [
        'stores',
        'menus',
        'menu-groups',
        'reviews',
        'feature_stores',
        'feature_tags',
      ],
      viewerActions,
    ),
  },
  {
    key: 'store_admin',
    label: 'Store Admin',
    scope: 'store',
    permissions: buildPermissions(storeManagementResources, adminCrudActions),
  },
  {
    key: 'store_review_admin',
    label: 'Store Review Admin',
    scope: 'store',
    permissions: buildPermissions(reviewManagementResources, adminCrudActions),
  },
  {
    key: 'store_viewer',
    label: 'Store Viewer',
    scope: 'store',
    permissions: buildPermissions(
      ['stores', 'menus', 'menu-groups', 'reviews'],
      viewerActions,
    ),
  },
]

export function getAdminRoleTemplates(
  scope?: AdminRoleTemplateScope,
): AdminRoleTemplate[] {
  if (!scope) {
    return [...ADMIN_ROLE_TEMPLATES]
  }

  return ADMIN_ROLE_TEMPLATES.filter((template) => template.scope === scope)
}

