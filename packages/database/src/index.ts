import type { TenantScoped } from '@repo/types'

export function tenantWhere(tenantId: string) {
  return {
    tenant_id: {
      equals: tenantId,
    },
  }
}

export function withTenant<T extends Record<string, unknown>>(
  tenantId: string,
  data: T,
): T & TenantScoped {
  return {
    ...data,
    tenant_id: tenantId,
  }
}

