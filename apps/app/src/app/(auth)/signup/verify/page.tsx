import { getTranslations } from 'next-intl/server'

import { AuthShell } from '@/components/organisms/auth-shell'
import { SignupVerifyClient } from '@/components/organisms/signup-verify-client'

type SignupVerifyPageProps = {
  searchParams?: Promise<{
    token?: string
  }>
}

export default async function SignupVerifyPage({
  searchParams,
}: SignupVerifyPageProps) {
  const t = await getTranslations('auth.signupVerify')
  const resolvedSearchParams = searchParams ? await searchParams : undefined
  const token = resolvedSearchParams?.token?.trim() || ''

  return (
    <AuthShell
      brand={t('brand')}
      title={t('loadingTitle')}
      subtitle={t('loadingSubtitle')}
      help={t('loadingNote')}
    >
      <SignupVerifyClient token={token} />
    </AuthShell>
  )
}
