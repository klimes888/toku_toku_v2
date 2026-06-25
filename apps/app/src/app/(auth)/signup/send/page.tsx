import Link from 'next/link'
import { CheckCircle2, MailCheck, ShieldCheck } from 'lucide-react'
import { getTranslations } from 'next-intl/server'

type SignupSendPageProps = {
  searchParams?: {
    email?: string
  }
}

export default async function SignupSendPage({
  searchParams,
}: SignupSendPageProps) {
  const t = await getTranslations('auth.signupSend')
  const email = searchParams?.email?.trim() || ''

  return (
    <section className="w-full max-w-xl rounded-[2rem] border border-border bg-card p-8 shadow-[0_28px_120px_rgba(0,0,0,0.45)] backdrop-blur-xl">
      <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-secondary/25 bg-secondary/15">
        <MailCheck className="h-7 w-7 text-secondary" />
      </div>

      <p className="mt-5 text-sm font-semibold tracking-[0.28em] text-secondary uppercase">
        {t('brand')}
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
        {t('title')}
      </h1>
      <p className="mt-3 text-sm leading-7 text-muted-foreground">
        {t('subtitle', { email: email || t('fallbackEmail') })}
      </p>

      <div className="mt-6 grid gap-3 rounded-2xl border border-border bg-background/60 p-4">
        <p className="flex items-start gap-2 text-sm text-foreground">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
          {t('checkInbox')}
        </p>
        <p className="flex items-start gap-2 text-xs leading-6 text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
          {t('tokenNotice')}
        </p>
      </div>

      <div className="mt-6 grid gap-3">
        <Link
          href="/login"
          className="inline-flex h-12 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg shadow-black/10 transition hover:brightness-[1.02] active:brightness-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
        >
          {t('backToLogin')}
        </Link>
        <Link
          href="/signup"
          className="inline-flex h-12 items-center justify-center rounded-2xl border border-border bg-transparent px-5 text-sm font-semibold text-foreground transition hover:bg-card active:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
        >
          {t('retry')}
        </Link>
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        {t('help')}
      </p>
    </section>
  )
}
