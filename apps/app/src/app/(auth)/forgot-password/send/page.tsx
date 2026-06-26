import { CheckCircle2, MailCheck, ShieldCheck } from 'lucide-react'
import { getTranslations } from 'next-intl/server'

import { AuthStatusCard } from '@/components/organisms/auth-status-card'

type ForgotPasswordSendPageProps = {
  searchParams?: Promise<{
    email?: string
  }>
}

export default async function ForgotPasswordPage({
  searchParams,
}: ForgotPasswordSendPageProps) {
  const t = await getTranslations('auth.forgotPasswordSend')
  const resolvedSearchParams = searchParams ? await searchParams : undefined
  const email = resolvedSearchParams?.email?.trim() || ''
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
              href="/forgot-password"
              className="inline-flex h-12 items-center justify-center rounded-2xl border border-border bg-transparent px-5 text-sm font-semibold text-foreground transition hover:bg-card active:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
            >
              {t('retry')}
            </a>
          </>
        }
        footer={t('help')}
      />
    </>
  )
}
