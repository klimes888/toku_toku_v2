import { getTranslations } from 'next-intl/server'

import { AuthShell } from '@/components/organisms/auth-shell'
import { SignupVerifyClient } from '@/components/organisms/signup-verify-client'

type SignupVerifyPageProps = {
  searchParams?: {
    token?: string
  }
}

export default async function SignupVerifyPage({
  searchParams,
}: SignupVerifyPageProps) {
  const t = await getTranslations('auth.signupVerify')
  const token = searchParams?.token?.trim() || ''

  return (
    <AuthShell
      brand={t('brand')}
      title={t('title')}
      subtitle={t('subtitle')}
      help={t('help')}
    >
      <SignupVerifyClient token={token} />
    </AuthShell>
  )
}
