import { CheckCircle2, ShieldCheck } from 'lucide-react'
import { getTranslations } from 'next-intl/server'

import { AuthAutoRedirect } from '@/components/organisms/auth-auto-redirect'
import { AuthStatusCard } from '@/components/organisms/auth-status-card'

export default async function ForgotPasswordResetSuccessPage() {
  const t = await getTranslations('auth.forgotPasswordResetSuccess')
  return (
    <>
      <AuthStatusCard
        brand={t('brand')}
        title={t('title')}
        subtitle={t('subtitle')}
        icon={<CheckCircle2 className="h-7 w-7 text-secondary" />}
        highlights={[
          {
            icon: <ShieldCheck className="h-full w-full" />,
            text: t('check'),
          },
          {
            icon: <ShieldCheck className="h-full w-full" />,
            text: t('note'),
          },
        ]}
        actions={
          <a
            href="/login"
            className="inline-flex h-12 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg shadow-black/10 transition hover:brightness-[1.02] active:brightness-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
          >
            {t('goLogin')}
          </a>
        }
        footer={t('countdown')}
      />
      <AuthAutoRedirect href="/login" />
    </>
  )
}
