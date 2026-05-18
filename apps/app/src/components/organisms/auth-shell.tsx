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
      <div className="rounded-[2rem] border border-border bg-card/90 p-8 shadow-[0_32px_120px_rgba(0,0,0,0.42)] backdrop-blur-sm md:p-10">
        <div className="grid gap-3">
          <p className="text-sm font-semibold tracking-[0.26em] text-secondary uppercase">
            {brand}
          </p>
          <h1 className="text-3xl leading-tight font-semibold tracking-tight text-foreground md:text-4xl">
            {title}
          </h1>
          <p className="max-w-2xl text-sm leading-7 text-muted-foreground md:text-[0.95rem]">
            {subtitle}
          </p>
        </div>

        <div className="mt-9">{children}</div>
      </div>

      {help ? (
        <p className="mt-6 text-center text-xs text-muted-foreground">
          {help}
        </p>
      ) : null}
    </section>
  )
}
