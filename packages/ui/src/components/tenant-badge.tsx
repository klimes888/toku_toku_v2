import type { TenantDTO } from '@repo/types'

type TenantBadgeProps = {
  tenant: Pick<TenantDTO, 'name' | 'tenant_id'>
}

export function TenantBadge({ tenant }: TenantBadgeProps) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.4rem',
        borderRadius: '999px',
        background: '#111827',
        color: '#f9fafb',
        padding: '0.45rem 0.8rem',
        fontSize: '0.875rem',
      }}
    >
      <span>{tenant.name}</span>
      <span style={{ opacity: 0.7 }}>{tenant.tenant_id}</span>
    </span>
  )
}

