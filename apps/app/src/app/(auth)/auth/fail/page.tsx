import Link from 'next/link'
import { CircleAlert, LifeBuoy } from 'lucide-react'
import { useTranslations } from 'next-intl'

export default function AuthFailPage() {
  const t = useTranslations('auth.token.fail')

  return (
    <section className="w-full max-w-xl rounded-[2rem] border border-border bg-card/90 p-8 shadow-[0_32px_120px_rgba(0,0,0,0.42)] backdrop-blur-sm md:p-10">
      <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/15">
        <CircleAlert className="h-7 w-7 text-destructive" />
      </div>
      <p className="mt-5 text-sm font-semibold tracking-[0.26em] text-secondary uppercase">
        {t('brand')}
      </p>
      <h1 className="mt-3 text-3xl leading-tight font-semibold tracking-tight text-foreground md:text-4xl">
        {t('title')}
      </h1>
      <p className="mt-3 text-sm leading-7 text-muted-foreground md:text-[0.95rem]">
        {t('subtitle')}
      </p>

      <div className="mt-6 rounded-2xl border border-border bg-background/60 p-4">
        <p className="flex items-start gap-2 text-xs leading-6 text-muted-foreground">
          <LifeBuoy className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
          {t('notice')}
        </p>
      </div>

      <div className="mt-7 grid gap-3">
        <Link
          href="/forgot-password"
          className="inline-flex h-12 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg shadow-black/10 transition hover:brightness-[1.02] active:brightness-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
        >
          {t('retry')}
        </Link>
        <Link
          href="/login"
          className="inline-flex h-12 items-center justify-center rounded-2xl border border-border bg-transparent px-5 text-sm font-semibold text-foreground transition hover:bg-card active:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
        >
          {t('goLogin')}
        </Link>
      </div>
    </section>
  )
}
