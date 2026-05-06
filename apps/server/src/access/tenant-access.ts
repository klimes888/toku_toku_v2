import { tenantWhere } from '@repo/database'
import type { Access, FieldHook } from 'payload'

function getRequestTenantId(req: { user?: unknown } | null | undefined) {
  if (!req || typeof req.user !== 'object' || req.user === null) {
    return null
  }

  const maybeTenantUser = req.user as { tenant_id?: string | null }
  return maybeTenantUser.tenant_id ?? null
}

export const tenantReadAccess: Access = ({ req }) => {
  const tenantId = getRequestTenantId(req)
  
  if (!tenantId) {
    return false
  }

  return tenantWhere(tenantId)
}

export const tenantCreateAccess: Access = ({ req }) => {
  const tenantId = getRequestTenantId(req)
  return Boolean(tenantId)
}

export const tenantBootstrapAccess: Access = ({ req }) => {
  const tenantId = getRequestTenantId(req)
  return Boolean(tenantId)
}

export const syncTenantField: FieldHook = ({ req, value }) => {
  return getRequestTenantId(req) ?? value
}
