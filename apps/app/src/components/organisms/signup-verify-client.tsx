'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { verifySignupTokenAction } from '@/actions/signup.actions'

type SignupVerifyClientProps = {
  token: string
}

export function SignupVerifyClient({ token }: SignupVerifyClientProps) {
  const t = useTranslations('auth.signupVerify')
  const router = useRouter()
  const [status, setStatus] = React.useState<'loading' | 'success' | 'fail'>('loading')
  const [message, setMessage] = React.useState<string | null>(null)

  React.useEffect(() => {
    let active = true
    let timer: number | undefined

    const run = async () => {
      const result = await verifySignupTokenAction(token)
      if (!active) return

      if (result.ok) {
        setStatus('success')
        setMessage(result.email ? t('successWithEmail', { email: result.email }) : t('success'))
        timer = window.setTimeout(() => {
          router.replace('/signup/verify/success')
        }, 300)
        return
      }

      setStatus('fail')
      setMessage(result.message || t('fail'))
      timer = window.setTimeout(() => {
        router.replace('/signup/verify/fail')
      }, 300)
    }

    void run()

    return () => {
      active = false
      if (timer) {
        window.clearTimeout(timer)
      }
    }
  }, [router, t, token])

  return (
    <section className="w-full max-w-xl rounded-[2rem] border border-border bg-card p-8 shadow-[0_28px_120px_rgba(0,0,0,0.45)] backdrop-blur-xl">
      <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-secondary/25 bg-secondary/15">
        {status === 'loading' ? (
          <Loader2 className="h-7 w-7 animate-spin text-secondary" />
        ) : status === 'success' ? (
          <CheckCircle2 className="h-7 w-7 text-secondary" />
        ) : (
          <AlertCircle className="h-7 w-7 text-destructive" />
        )}
      </div>

      <p className="mt-5 text-sm font-semibold tracking-[0.28em] text-secondary uppercase">
        {t('brand')}
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
        {status === 'success' ? t('successTitle') : status === 'fail' ? t('failTitle') : t('loadingTitle')}
      </h1>
      <p className="mt-3 text-sm leading-7 text-muted-foreground">
        {message ?? t('loadingSubtitle')}
      </p>

      <div className="mt-6 grid gap-3 rounded-2xl border border-border bg-background/60 p-4">
        <p className="flex items-start gap-2 text-sm text-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
          {status === 'success' ? t('successNote') : status === 'fail' ? t('failNote') : t('loadingNote')}
        </p>
      </div>
    </section>
  )
}
