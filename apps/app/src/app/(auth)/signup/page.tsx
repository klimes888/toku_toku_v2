import { useTranslations } from 'next-intl'

import { AuthShell } from '@/components/organisms/auth-shell'
import { SignupForm } from '@/components/organisms/signup-form'

export default function SignupPage() {
  const t = useTranslations('auth.signup')
  return (
    <AuthShell
      brand={t('brand')}
      title={t('title')}
      subtitle={t('subtitle')}
      help={t('help')}
    >
      <SignupForm />
    </AuthShell>
  )
}
