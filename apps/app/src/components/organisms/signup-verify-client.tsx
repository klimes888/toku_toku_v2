'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { verifySignupTokenAction } from '@/actions/signup.actions'
import { AuthStatusCard } from '@/components/organisms/auth-status-card'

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
    <AuthStatusCard
      brand={t('brand')}
      title={
        status === 'success'
          ? t('successTitle')
          : status === 'fail'
            ? t('failTitle')
            : t('loadingTitle')
      }
      subtitle={message ?? t('loadingSubtitle')}
      icon={
        status === 'loading' ? (
          <Loader2 className="h-7 w-7 animate-spin text-secondary" />
        ) : status === 'success' ? (
          <CheckCircle2 className="h-7 w-7 text-secondary" />
        ) : (
          <AlertCircle className="h-7 w-7 text-destructive" />
        )
      }
      highlights={[
        {
          icon: <ShieldCheck className="h-full w-full" />,
          text:
            status === 'success'
              ? t('successNote')
              : status === 'fail'
                ? t('failNote')
                : t('loadingNote'),
          tone: status === 'fail' ? 'destructive' : 'secondary',
        },
      ]}
    />
  )
}
