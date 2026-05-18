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
    <section className="w-full max-w-xl">
      <div className="rounded-[2rem] border border-border bg-card p-8 shadow-[0_28px_120px_rgba(0,0,0,0.45)] backdrop-blur-xl">
        <div className="grid gap-3">
          <p className="text-sm font-semibold tracking-[0.28em] text-secondary uppercase">
            {brand}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          <p className="text-sm leading-7 text-muted-foreground">
            {subtitle}
          </p>
        </div>

        <div className="mt-8">{children}</div>
      </div>

      {help ? (
        <p className="mt-6 text-center text-xs text-muted-foreground">
          {help}
        </p>
      ) : null}
    </section>
  )
}
