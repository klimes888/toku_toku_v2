const links = [
  { href: '/admin', label: 'Open Payload Admin' },
  { href: '/api/graphql-playground', label: 'GraphQL Playground' },
  { href: '/api/stores', label: 'Example REST endpoint' },
]

export default function ServerHomePage() {
  return (
    <main className="px-6 py-16">
      <section className="mx-auto max-w-4xl rounded-3xl bg-white p-8 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
        <h1 className="mt-0 text-4xl font-semibold tracking-tight text-slate-950">
          Payload backend is mounted in this app.
        </h1>
        <p className="text-lg leading-8 text-slate-700">
          This service hosts the admin UI, REST API, GraphQL API, and PostgreSQL
          data layer.
        </p>
        <ul className="grid gap-3 pl-5 text-slate-800">
          {links.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                className="font-medium underline decoration-slate-300 underline-offset-4"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
