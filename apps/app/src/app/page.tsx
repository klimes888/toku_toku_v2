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
  const serverUrl =
    process.env.NEXT_PUBLIC_SERVER_URL ?? 'http://localhost:8000'

  return (
    <main className="min-h-screen px-6 py-16">
      <section className="mx-auto grid max-w-6xl gap-8">
        <div className="grid gap-4 rounded-[1.75rem] bg-white/80 p-8 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur-sm">
          <TenantBadge tenant={tenant} />
          <div className="grid max-w-3xl gap-3">
            <h1 className="m-0 text-5xl leading-none font-semibold tracking-tight text-balance md:text-7xl">
              Shared-package frontend for a tenant-aware SaaS stack.
            </h1>
            <p className="m-0 max-w-3xl text-lg leading-8 text-slate-700">
              <code className="rounded bg-slate-950 px-1.5 py-0.5 text-sm text-slate-50">
                apps/app
              </code>{' '}
              imports DTOs from{' '}
              <code className="rounded bg-slate-200 px-1.5 py-0.5 text-sm">
                @repo/types
              </code>{' '}
              and reusable React components from{' '}
              <code className="rounded bg-slate-200 px-1.5 py-0.5 text-sm">
                @repo/ui
              </code>
              . The dedicated Payload server lives separately at{' '}
              <a
                href={serverUrl}
                className="underline decoration-2 underline-offset-4"
              >
                {serverUrl}
              </a>
              .
            </p>
          </div>
        </div>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {stores.map((store) => (
            <article
              key={store.id}
              className="rounded-3xl border border-slate-200/70 bg-white p-6 shadow-sm transition-transform duration-200 hover:-translate-y-1"
            >
              <p className="m-0 text-sm font-medium tracking-[0.14em] text-slate-500 uppercase">
                {store.category}
              </p>
              <h2 className="mb-2 text-2xl font-semibold text-slate-950">
                {store.name}
              </h2>
              <p className="m-0 text-slate-700">{store.address}</p>
            </article>
          ))}
        </section>
      </section>
    </main>
  )
}
