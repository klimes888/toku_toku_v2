import * as React from 'react'

export type AuthStatusCardHighlight = {
  icon: React.ReactNode
  text: React.ReactNode
  tone?: 'secondary' | 'destructive'
}

export type AuthStatusCardProps = {
  brand: string
  title: React.ReactNode
  subtitle?: React.ReactNode
  icon: React.ReactNode
  highlights?: AuthStatusCardHighlight[]
  actions?: React.ReactNode
  footer?: React.ReactNode
}

export function AuthStatusCard({
  brand,
  title,
  subtitle,
  icon,
  highlights = [],
  actions,
  footer,
}: AuthStatusCardProps) {
  return (
    <section className="w-full max-w-xl rounded-[2rem] border border-border bg-card p-8 shadow-[0_28px_120px_rgba(0,0,0,0.45)] backdrop-blur-xl">
      <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-secondary/25 bg-secondary/15">
        {icon}
      </div>

      <p className="mt-5 text-sm font-semibold tracking-[0.28em] text-secondary uppercase">
        {brand}
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
        {title}
      </h1>
      {subtitle ? (
        <p className="mt-3 text-sm leading-7 text-muted-foreground">
          {subtitle}
        </p>
      ) : null}

      {highlights.length > 0 ? (
        <div className="mt-6 grid gap-3 rounded-2xl border border-border bg-background/60 p-4">
          {highlights.map((item, index) => (
            <p
              key={index}
              className={`flex items-start gap-2 text-sm ${
                item.tone === 'destructive' ? 'text-destructive' : 'text-foreground'
              }`}
            >
              <span
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  item.tone === 'destructive'
                    ? 'text-destructive'
                    : 'text-secondary'
                }`}
              >
                {item.icon}
              </span>
              <span className="min-w-0 flex-1">{item.text}</span>
            </p>
          ))}
        </div>
      ) : null}

      {actions ? <div className="mt-6 grid gap-3">{actions}</div> : null}

      {footer ? <div className="mt-6 text-center text-xs text-muted-foreground">{footer}</div> : null}
    </section>
  )
}
