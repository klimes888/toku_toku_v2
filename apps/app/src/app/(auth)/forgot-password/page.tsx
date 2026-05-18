import { useTranslations } from 'next-intl'

import { AuthShell } from '@/components/organisms/auth-shell'
import { ForgotPasswordForm } from '@/components/organisms/forgot-password-form'

export default function ForgotPasswordPage() {
  const t = useTranslations('auth.forgotPassword')
  return (
    <AuthShell
      brand={t('brand')}
      title={t('title')}
      subtitle={t('subtitle')}
      help={t('help')}
    >
      <ForgotPasswordForm />
    </AuthShell>
  )
}
