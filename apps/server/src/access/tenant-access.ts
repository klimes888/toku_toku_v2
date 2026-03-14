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

export const tenantCreateAccess: Access = ({ req, data }) => {
  const tenantId = getRequestTenantId(req)

  if (!tenantId) {
    return Boolean(data?.tenant_id)
  }

  return data?.tenant_id === tenantId
}

export const tenantBootstrapAccess: Access = ({ req, data }) => {
  const tenantId = getRequestTenantId(req)

  if (!tenantId) {
    return Boolean(data?.tenant_id)
  }

  return data?.tenant_id === tenantId
}

export const syncTenantField: FieldHook = ({ req, value }) => {
  return value ?? getRequestTenantId(req)
}
