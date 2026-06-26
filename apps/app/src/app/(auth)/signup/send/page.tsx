import { CheckCircle2, MailCheck, ShieldCheck } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { AuthAutoRedirect } from '@/components/organisms/auth-auto-redirect'
import { AuthStatusCard } from '@/components/organisms/auth-status-card'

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
    <>
      <AuthStatusCard
        brand={t('brand')}
        title={t('title')}
        subtitle={t('subtitle', { email: email || t('fallbackEmail') })}
        icon={<MailCheck className="h-7 w-7 text-secondary" />}
        highlights={[
          {
            icon: <CheckCircle2 className="h-full w-full" />,
            text: t('checkInbox'),
          },
          {
            icon: <ShieldCheck className="h-full w-full" />,
            text: t('tokenNotice'),
          },
        ]}
        actions={
          <>
            <a
              href="/login"
              className="inline-flex h-12 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg shadow-black/10 transition hover:brightness-[1.02] active:brightness-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
            >
              {t('backToLogin')}
            </a>
            <a
              href="/signup"
              className="inline-flex h-12 items-center justify-center rounded-2xl border border-border bg-transparent px-5 text-sm font-semibold text-foreground transition hover:bg-card active:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
            >
              {t('retry')}
            </a>
          </>
        }
        footer={t('help')}
      />
      <AuthAutoRedirect href="/login" />
    </>
  )
}
