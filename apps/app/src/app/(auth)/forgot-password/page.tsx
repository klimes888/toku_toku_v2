import { getTranslations } from 'next-intl/server'

import { AuthShell } from '@/components/organisms/auth-shell'
import { ForgotPasswordForm } from '@/components/organisms/forgot-password-form'

export default async function ForgotPasswordPage() {
  const t = await getTranslations('auth.forgotPassword')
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
