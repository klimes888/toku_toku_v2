import type { TenantDTO } from '@repo/types'

type TenantBadgeProps = {
  tenant: Pick<TenantDTO, 'name' | 'tenant_id'>
}

export function TenantBadge({ tenant }: TenantBadgeProps) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-2 text-sm text-slate-50">
      <span>{tenant.name}</span>
      <span className="opacity-70">{tenant.tenant_id}</span>
    </span>
  )
}
