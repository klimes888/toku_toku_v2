import * as React from 'react'

export type AuthShellProps = {
  brand: string
  title: string
  subtitle: string
  help?: string
  children: React.ReactNode
}

export function AuthShell({ brand, title, subtitle, help, children }: AuthShellProps) {
  return (
    <section className="w-full max-w-2xl">
      <div className="relative overflow-hidden rounded-[2rem] border border-white/12 bg-[color:var(--card)]/72 p-8 shadow-[0_30px_120px_rgba(0,0,0,0.42)] backdrop-blur-xl md:p-10">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,214,170,0.12),transparent_36%),radial-gradient(circle_at_bottom_left,rgba(255,122,89,0.08),transparent_28%)]" />
        <div className="relative grid gap-3">
          <p className="text-sm font-semibold uppercase tracking-[0.28em] text-secondary">
            {brand}
          </p>
          <h1 className="text-3xl font-semibold leading-tight tracking-tight text-foreground md:text-4xl">
            {title}
          </h1>
          <p className="max-w-2xl text-sm leading-7 text-foreground/78 md:text-[0.95rem]">
            {subtitle}
          </p>
        </div>

        <div className="relative mt-9">{children}</div>
      </div>

      {help ? (
        <p className="mt-6 text-center text-xs text-foreground/70">
          {help}
        </p>
      ) : null}
    </section>
  )
}
