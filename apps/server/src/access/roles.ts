import type { Access } from 'payload'

export const GLOBAL_ROLES = [
  'system_owner',
  'system_admin',
  'system_operator',
] as const

export const ACCOUNT_TYPE = ['system', 'staff', 'consumer'] as const

export const ACCOUNT_STATUSES = [
  'active',
  'restricted',
  'suspended',
  'banned',
] as const

export const MEMBERSHIP_LEVELS = ['member', 'verified', 'premium'] as const

export type GlobalRole = (typeof GLOBAL_ROLES)[number]
export type AccountType = (typeof ACCOUNT_TYPE)[number]
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number]
export type MembershipLevel = (typeof MEMBERSHIP_LEVELS)[number]

type AccessUserLike = {
  id?: string | number
  global_roles?: GlobalRole[] | null
  account_type?: AccountType | null
  account_status?: AccountStatus | null
}

function getAccessUser(
  req: { user?: unknown } | null | undefined,
): AccessUserLike | null {
  if (!req || typeof req.user !== 'object' || req.user === null) {
    return null
  }

  return req.user as AccessUserLike
}

export function getGlobalRoles(
  req: { user?: unknown } | null | undefined,
): GlobalRole[] {
  const user = getAccessUser(req)
  return Array.isArray(user?.global_roles) ? user.global_roles : []
}

export function hasGlobalRole(
  req: { user?: unknown } | null | undefined,
  role: GlobalRole,
): boolean {
  return getGlobalRoles(req).includes(role)
}

export function isSystemOwner(
  req: { user?: unknown } | null | undefined,
): boolean {
  return hasGlobalRole(req, 'system_owner')
}

export function isSystemAdmin(
  req: { user?: unknown } | null | undefined,
): boolean {
  return isSystemOwner(req) || hasGlobalRole(req, 'system_admin')
}

export function isSystemOperator(
  req: { user?: unknown } | null | undefined,
): boolean {
  return isSystemAdmin(req) || hasGlobalRole(req, 'system_operator')
}

export function getAccountStatus(
  req: { user?: unknown } | null | undefined,
): AccountStatus | null {
  const user = getAccessUser(req)
  return user?.account_status ?? null
}

export function getAccountType(
  req: { user?: unknown } | null | undefined,
): AccountType | null {
  const user = getAccessUser(req)
  return user?.account_type ?? null
}

export function canAccessAdminByAccountType(
  req: { user?: unknown } | null | undefined,
): boolean {
  const accountType = getAccountType(req)
  return accountType === 'system' || accountType === 'staff'
}

export function isSuspendedLikeAccount(
  req: { user?: unknown } | null | undefined,
): boolean {
  const status = getAccountStatus(req)
  return status === 'suspended' || status === 'banned'
}

export function isRestrictedAccount(
  req: { user?: unknown } | null | undefined,
): boolean {
  return getAccountStatus(req) === 'restricted'
}

export const systemOwnerAccess: Access = async ({ req }) => isSystemOwner(req)
export const systemAdminAccess: Access = async ({ req }) => isSystemAdmin(req)
export const systemOperatorAccess: Access = async ({ req }) =>
  isSystemOperator(req)
