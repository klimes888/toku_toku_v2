import type { StoreDTO, TenantDTO } from '@repo/types'
import { TenantBadge } from '@repo/ui'

const tenant: TenantDTO = {
  tenant_id: 'tenant_tokyo',
  name: 'Tokyo Food Ops',
  slug: 'tokyo-food-ops',
}

const stores: StoreDTO[] = [
  {
    id: 'store-shibuya',
    tenant_id: tenant.tenant_id,
    name: 'Shibuya Flagship',
    address: 'Shibuya, Tokyo',
    category: 'Izakaya',
  },
  {
    id: 'store-ginza',
    tenant_id: tenant.tenant_id,
    name: 'Ginza Lunch Lab',
    address: 'Ginza, Tokyo',
    category: 'Teishoku',
  },
]

export default function HomePage() {
  const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL ?? 'http://localhost:3001'

  return (
    <main
      style={{
        minHeight: '100vh',
        padding: '4rem 1.5rem',
      }}
    >
      <section
        style={{
          margin: '0 auto',
          maxWidth: '72rem',
          display: 'grid',
          gap: '2rem',
        }}
      >
        <div
          style={{
            display: 'grid',
            gap: '1rem',
            padding: '2rem',
            borderRadius: '1.75rem',
            background: 'rgba(255, 255, 255, 0.78)',
            boxShadow: '0 24px 80px rgba(15, 23, 42, 0.08)',
            backdropFilter: 'blur(14px)',
          }}
        >
          <TenantBadge tenant={tenant} />
          <div style={{ display: 'grid', gap: '0.75rem', maxWidth: '46rem' }}>
            <h1 style={{ margin: 0, fontSize: 'clamp(2.5rem, 6vw, 4.8rem)' }}>
              Shared-package frontend for a tenant-aware SaaS stack.
            </h1>
            <p style={{ margin: 0, fontSize: '1.05rem', lineHeight: 1.7 }}>
              `apps/app` imports DTOs from <code>@repo/types</code> and reusable
              React components from <code>@repo/ui</code>. The dedicated Payload
              server lives separately at{' '}
              <a href={serverUrl} style={{ textDecoration: 'underline' }}>
                {serverUrl}
              </a>
              .
            </p>
          </div>
        </div>

        <section
          style={{
            display: 'grid',
            gap: '1rem',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          }}
        >
          {stores.map((store) => (
            <article
              key={store.id}
              style={{
                padding: '1.5rem',
                borderRadius: '1.5rem',
                background: '#ffffff',
                border: '1px solid rgba(148, 163, 184, 0.2)',
              }}
            >
              <p style={{ margin: 0, color: '#475569', fontSize: '0.85rem' }}>
                {store.category}
              </p>
              <h2 style={{ marginBottom: '0.5rem' }}>{store.name}</h2>
              <p style={{ margin: 0, color: '#334155' }}>{store.address}</p>
            </article>
          ))}
        </section>
      </section>
    </main>
  )
}

