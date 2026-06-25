import { getTranslations } from 'next-intl/server'

import { AuthShell } from '@/components/organisms/auth-shell'
import { SignupForm } from '@/components/organisms/signup-form'
import { signupAction } from '@/actions/signup.actions'

export default async function SignupPage() {
  const t = await getTranslations('auth.signup')
  return (
    <AuthShell
      brand={t('brand')}
      title={t('title')}
      subtitle={t('subtitle')}
      help={t('help')}
    >
      <SignupForm onSubmitPayload={signupAction} />
    </AuthShell>
  )
}
