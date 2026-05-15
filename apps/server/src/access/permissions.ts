export const PERMISSION_ACTIONS = [
  'read',
  'create',
  'update',
  'delete',
  'admin_ui_access',
] as const

export const PERMISSION_RESOURCES = [
  'permissions',
  'roles',
  'tenants',
  'access_grants',
  'stores',
  'users',
  'reviews',
  'ranking_segments',
  'store_rankings',
  'ranking_factors',
  'store_ranking_factors',
  'popular-times',
  'images',
  'profiles',
  'staff-profiles',
  'menu-groups',
  'menus',
  'store_price_range',
  'genres',
  'payments',
  'store_opening_hours',
  'store_special_hours',
  'seats',
  'categories',
  'location-categories',
  'ratings',
  'feature_tags',
  'feature_stores',
] as const

export type PermissionAction = (typeof PERMISSION_ACTIONS)[number]
export type PermissionResource = (typeof PERMISSION_RESOURCES)[number]
export type Permission = `${PermissionResource}.${PermissionAction}`

export function toPermission(
  resource: PermissionResource,
  action: PermissionAction,
): Permission {
  return `${resource}.${action}`
}
