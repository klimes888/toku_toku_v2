const links = [
  { href: '/admin', label: 'Open Payload Admin' },
  { href: '/api/graphql-playground', label: 'GraphQL Playground' },
  { href: '/api/stores', label: 'Example REST endpoint' },
]

export default function ServerHomePage() {
  return (
    <main style={{ padding: '4rem 1.5rem' }}>
      <section
        style={{
          margin: '0 auto',
          maxWidth: '56rem',
          padding: '2rem',
          borderRadius: '1.5rem',
          background: '#ffffff',
          boxShadow: '0 24px 80px rgba(15, 23, 42, 0.08)',
        }}
      >
        <h1 style={{ marginTop: 0 }}>Payload backend is mounted in this app.</h1>
        <p>
          This service hosts the admin UI, REST API, GraphQL API, and PostgreSQL
          data layer.
        </p>
        <ul>
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}

